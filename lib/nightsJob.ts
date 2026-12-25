import { EmailSend } from "@/models/EmailSend";
import { Fixture } from "@/models/Fixture";
import { Member } from "@/models/Member";
import { emailBatch } from "./email/batch";
import { nightsEmail } from "./email/nights";
import { marketingBlocked } from "./email/ready";
import { MAX_ATTEMPTS, sendEmail } from "./email/send";
import { LAST_CALL_MS, matchdaySendAt } from "./fixtures/sendTime";
import { addDays, lagosDate, lagosTime, weekdayOf } from "./lagos";
import { soonest, upcomingNights, type NightInfo } from "./nights";

export type NightsResult = { nights: number; sent: number; failed: number; skipped: number; stopped?: string; blocked?: string };

/** Members who get the Monday email. */
export const WANTS_NIGHTS = { "prefs.nights": true, "consent.marketingAt": { $type: "date" }, emailOptOut: { $ne: true } } as const;

/** At most this many Nights in one email. */
const MAX_NIGHTS = 3;

/** Mondays, 10am to 8pm in Lagos, whatever the server's time zone. */
const isSendTime = (now: Date) => {
  const today = lagosDate(now);
  return weekdayOf(today) === 1 && now >= lagosTime(today, "10:00") && now < lagosTime(today, "20:00");
};

/** Up to three, putting days when their team isn't playing first; then in date order. */
export const pickNights = (nights: NightInfo[], teamDays: ReadonlySet<string>): NightInfo[] => {
  const busy = (n: NightInfo) => Number(teamDays.has(n.dates[0]));
  return [...nights].sort((a, b) => busy(a) - busy(b) || soonest(a, b)).slice(0, MAX_NIGHTS).sort(soonest);
};

/**
 * "This week at Crobar", once a week to members who asked for Nights. Safe to run again and again on the day:
 * each run carries on where the last one stopped. sendEmail enforces one email a day and four a week.
 * Caller must have called dbConnect().
 */
export async function sendNightsEmails({
  now = new Date(),
  limit = Number(process.env.MATCHDAY_BATCH_LIMIT) || 500,
  paceMs = 125,
  atOnce = 8,
  budgetMs = 40_000,
} = {}): Promise<NightsResult> {
  const batch = emailBatch({ limit, paceMs, atOnce, budgetMs });
  const result: NightsResult = { nights: 0, sent: 0, failed: 0, skipped: 0 };
  const blocked = marketingBlocked();
  if (blocked) return { ...result, blocked };
  if (!isSendTime(now)) return result;

  const today = lagosDate(now);
  const nights = await upcomingNights(today, 7);
  result.nights = nights.length;
  if (!nights.length) return result;

  const [members, fixtures, done] = await Promise.all([
    Member.find(WANTS_NIGHTS, { email: 1, firstName: 1, teamId: 1, prefs: 1 }).lean(),
    Fixture.find({ lagosDate: { $gte: today, $lte: addDays(today, 6) }, status: "scheduled", suppressed: { $ne: true } }).lean(),
    // Anyone we've emailed today, or have given up on.
    EmailSend.distinct("memberId", {
      claimedAt: { $gte: lagosTime(today, "00:00") },
      $or: [{ status: { $in: ["claimed", "sent"] } }, { kind: "nights", attempts: { $gte: MAX_ATTEMPTS } }],
    }),
  ]);
  const emailed = new Set(done.map(String));

  const teamDays = new Map<string, Set<string>>();
  /** Teams whose match-day email is due today. It matters more, and a fan gets one email a day. */
  const matchEmailToday = new Set<string>();
  for (const f of fixtures) {
    const due =
      f.showing && !f.timeTbc && lagosDate(matchdaySendAt(f.kickoffAt)) === today && f.kickoffAt.getTime() > now.getTime() + LAST_CALL_MS;
    for (const team of [f.homeTeamId, f.awayTeamId].filter(Boolean).map(String)) {
      teamDays.set(team, (teamDays.get(team) ?? new Set()).add(f.lagosDate!));
      if (due) matchEmailToday.add(team);
    }
  }

  for (const m of members) {
    const team = String(m.teamId);
    if (emailed.has(String(m._id)) || (m.prefs?.matchday && matchEmailToday.has(team))) continue;
    const carryOn = await batch.add(() =>
      sendEmail({
        ...nightsEmail({ memberId: m._id, firstName: m.firstName, nights: pickNights(nights, teamDays.get(team) ?? new Set()), today }),
        to: m.email,
        kind: "nights",
        memberId: m._id,
        dedupeKey: `nights:${m._id}:${today}`,
      }),
    );
    if (!carryOn) break;
  }
  return { ...result, ...(await batch.finish()) };
}
