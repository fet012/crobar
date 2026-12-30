import type { Types } from "mongoose";
import { EmailSend } from "@/models/EmailSend";
import { Fixture, type FixtureDoc } from "@/models/Fixture";
import { Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { isInDraw } from "../draw";
import { emailBatch } from "../email/batch";
import { matchdayEmail } from "../email/matchday";
import { marketingBlocked } from "../email/ready";
import { emailedToday, MAX_ATTEMPTS, sendEmail } from "../email/send";
import { sendWelcome } from "../email/welcome";
import { lagosDate } from "../lagos";
import { toMatchInfo } from "./next";
import { LAST_CALL_MS, matchdaySendAt } from "./sendTime";

export type MatchdayResult = {
  matches: number;
  sent: number;
  failed: number;
  skipped: number;
  /** Failed welcome emails that went out this time. */
  welcomes: number;
  /** Set when the run ended early; the next one carries on. */
  stopped?: string;
  /** Set when no match-day emails can be sent at all. */
  blocked?: string;
};
type Match = FixtureDoc & { _id: Types.ObjectId };

const HOUR = 36e5;
/** Lagos hours when an email may arrive: never at night. */
const isDaytime = (now: Date) => {
  const h = new Date(now.getTime() + HOUR).getUTCHours();
  return h >= 8 && h < 22;
};

/** On the big screen, still on, at a known time. Checked again before each email. */
const ON = { showing: true, status: "scheduled", suppressed: { $ne: true }, timeTbc: { $ne: true } } as const;

/** Matches whose emails are due now. */
async function dueMatches(now: Date): Promise<Match[]> {
  const matches = await Fixture.find({
    ...ON,
    kickoffAt: { $gt: new Date(now.getTime() + LAST_CALL_MS), $lt: new Date(now.getTime() + 36 * HOUR) },
  })
    .sort({ kickoffAt: 1 })
    .lean();
  return matches.filter((f) => (f.homeTeamId || f.awayTeamId) && matchdaySendAt(f.kickoffAt) <= now);
}

/** Welcome emails that failed in the last day. Goes first: a new member's one email of the day is the welcome. */
async function retryWelcomes(now: Date): Promise<number> {
  const failed = await EmailSend.find({ kind: "welcome", status: "failed", attempts: { $lt: MAX_ATTEMPTS }, createdAt: { $gt: new Date(now.getTime() - 24 * HOUR) } })
    .limit(20)
    .lean();
  let sent = 0;
  for (const { memberId } of failed) {
    if (!memberId || (await emailedToday(memberId, now))) continue;
    if ((await sendWelcome(memberId, await isInDraw(memberId, now))) === "sent") sent++;
  }
  return sent;
}

/**
 * Email fans whose team is on the big screen. Runs every 15 minutes; safe to run twice at once.
 * "One email a day" is enforced in sendEmail by a unique index, not here.
 * Caller must have called dbConnect().
 */
export async function sendMatchdayEmails({
  now = new Date(),
  limit = Number(process.env.MATCHDAY_BATCH_LIMIT) || 500,
  paceMs = 125,
  atOnce = 8,
  budgetMs = 40_000,
} = {}): Promise<MatchdayResult> {
  const result: MatchdayResult = { matches: 0, sent: 0, failed: 0, skipped: 0, welcomes: 0 };
  const batch = emailBatch({ limit, paceMs, atOnce, budgetMs });
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) result.welcomes = await retryWelcomes(now);

  const blocked = marketingBlocked();
  if (blocked) return { ...result, blocked };
  if (!isDaytime(now)) return result;
  const due = await dueMatches(now);
  result.matches = due.length;
  if (!due.length) return result;

  const teams = await Team.find().lean();
  for (const team of teams) {
    const theirs = due.filter((f) => [String(f.homeTeamId), String(f.awayTeamId)].includes(String(team._id)));
    if (!theirs.length) continue;
    const day = lagosDate(theirs[0].kickoffAt);
    const today = theirs.filter((f) => lagosDate(f.kickoffAt) === day);
    const matches = today.map((f) => toMatchInfo(f, teams));

    const fans = await Member.find(
      { teamId: team._id, "prefs.matchday": true, "consent.marketingAt": { $type: "date" }, emailOptOut: { $ne: true } },
      { email: 1, firstName: 1 },
    ).lean();
    const done = new Set(
      (
        await EmailSend.distinct("memberId", {
          memberId: { $in: fans.map((m) => m._id) },
          $or: [
            { status: { $in: ["claimed", "sent"] }, claimedAt: { $gte: new Date(`${lagosDate(now)}T00:00:00+01:00`) } },
            { kind: "matchday", fixtureIds: { $in: today.map((f) => f._id) }, $or: [{ status: { $in: ["claimed", "sent"] } }, { attempts: { $gte: MAX_ATTEMPTS } }] },
          ],
        })
      ).map(String),
    );

    for (const m of fans) {
      if (done.has(String(m._id))) continue;
      const carryOn = await batch.add(async () => {
        // Staff may have unticked it, or the kick-off moved, since this run began.
        const stillOn = await Fixture.countDocuments({ ...ON, $or: today.map((f) => ({ _id: f._id, kickoffAt: f.kickoffAt })) });
        if (stillOn !== today.length) return "skipped";
        return sendEmail({
          ...matchdayEmail({ memberId: m._id, firstName: m.firstName, team: team.shortName, matches, now }),
          to: m.email,
          kind: "matchday",
          memberId: m._id,
          dedupeKey: `matchday:${m._id}:${day}`,
          fixtureIds: today.map((f) => f._id),
        });
      });
      if (!carryOn) return { ...result, ...(await batch.finish()) };
    }
  }
  return { ...result, ...(await batch.finish()) };
}
