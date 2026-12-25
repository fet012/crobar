import { z } from "zod";
import { EmailSend } from "@/models/EmailSend";
import { CronRun } from "@/models/CronRun";
import { Fixture } from "@/models/Fixture";
import { Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { marketingBlocked } from "../email/ready";
import { toMatchInfo, type MatchInfo } from "../fixtures/next";
import { refreshSuppressed, sameMatch, teamFinder } from "../fixtures/match";
import { lagosDate } from "../lagos";
import { hhmm, isoDate, requiredText } from "../validators";

export type MatchRow = MatchInfo & {
  id: string;
  source: "feed" | "manual";
  /** Lagos day. */
  date: string;
  timeTbc: boolean;
  status: "scheduled" | "postponed" | "cancelled" | "suspended" | "finished";
  showing: boolean;
  /** Members who support either side and want match-day emails. */
  toEmail: number;
  /** How many match-day emails about this match went out, and how many failed. */
  emailed: number;
  emailFailed: number;
};
export type MatchesResponse = { rows: MatchRow[]; lastSync: { at: string; ok: boolean } | null;
  /** Why match-day emails can't be sent yet, if they can't. */
  emailsBlocked: string | null;
};

/** From today on. Feed matches reach 14 days ahead; ones added by hand can be further off. */
export async function listMatches(now = new Date()): Promise<MatchesResponse> {
  const [fixtures, teams, counts, last] = await Promise.all([
    Fixture.find({ lagosDate: { $gte: lagosDate(now) }, suppressed: { $ne: true } }).sort({ kickoffAt: 1, _id: 1 }).limit(300).lean(),
    Team.find().lean(),
    Member.aggregate<{ _id: unknown; n: number }>([
      { $match: { "prefs.matchday": true, "consent.marketingAt": { $type: "date" }, emailOptOut: { $ne: true } } },
      { $group: { _id: "$teamId", n: { $sum: 1 } } },
    ]),
    CronRun.findOne({ job: "fixtures" }).sort({ at: -1 }).lean(),
  ]);
  const mails = await EmailSend.aggregate<{ _id: { f: unknown; s: string }; n: number }>([
    { $match: { kind: "matchday", fixtureIds: { $in: fixtures.map((f) => f._id) } } },
    { $unwind: "$fixtureIds" },
    { $group: { _id: { f: "$fixtureIds", s: "$status" }, n: { $sum: 1 } } },
  ]);
  const mailed = (id: unknown, status: string) => mails.find((m) => String(m._id.f) === String(id) && m._id.s === status)?.n ?? 0;
  const fans = new Map(counts.map((c) => [String(c._id), c.n]));
  return {
    rows: fixtures.map((f) => ({
      id: String(f._id),
      source: f.source,
      ...toMatchInfo(f, teams),
      date: f.lagosDate!,
      timeTbc: !!f.timeTbc,
      status: f.status,
      showing: !!f.showing,
      toEmail: (fans.get(String(f.homeTeamId)) ?? 0) + (fans.get(String(f.awayTeamId)) ?? 0),
      emailed: mailed(f._id, "sent"),
      emailFailed: mailed(f._id, "failed"),
    })),
    lastSync: last && { at: last.at.toISOString(), ok: last.ok },
    emailsBlocked: marketingBlocked(),
  };
}

export const matchSchema = z
  .object({
    home: requiredText(80, "Who’s the home team?"),
    away: requiredText(80, "Who’s the away team?"),
    competition: requiredText(80, "Which competition is it?"),
    date: isoDate,
    time: hhmm,
    showing: z.boolean().default(false),
  })
  .transform((v, ctx) => {
    // Typed in Lagos time, which is UTC+1 all year.
    const kickoffAt = new Date(`${v.date}T${v.time}:00+01:00`);
    if (Number.isNaN(kickoffAt.getTime()) || lagosDate(kickoffAt) !== v.date) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "Check the date." });
      return z.NEVER;
    }
    return { ...v, kickoffAt };
  });

export function matchError(e: z.ZodError): string {
  const issue = e.issues[0];
  if (issue?.path[0] === "date") return "Check the date.";
  if (issue?.path[0] === "time") return "Check the kick-off time.";
  return issue?.code === "invalid_type" ? "Fill in both teams and the competition." : (issue?.message ?? "Check the match.");
}

/** Shown to staff as it is. */
export class MatchProblem extends Error {}

/** Add a match by hand, or change one (`id`). Returns a note for staff, or null if there's nothing to change. */
export async function saveMatch(
  v: z.output<typeof matchSchema>,
  { id, staffId, now = new Date() }: { id?: string; staffId: unknown; now?: Date },
): Promise<{ note: string } | null> {
  const { byName } = await teamFinder();
  const [home, away] = [byName(v.home), byName(v.away)];
  const fields = {
    homeTeamId: home?._id ?? null,
    awayTeamId: away?._id ?? null,
    homeName: home?.shortName ?? v.home,
    awayName: away?.shortName ?? v.away,
    competition: { name: v.competition },
    kickoffAt: v.kickoffAt,
    showing: v.showing,
  };
  if (fields.homeName.toLowerCase() === fields.awayName.toLowerCase()) throw new MatchProblem("Pick two different teams.");
  if (v.kickoffAt <= now) throw new MatchProblem("That kick-off has already passed. Check the date and time.");

  const f = id ? await Fixture.findOne({ _id: id, source: "manual" }) : new Fixture({ source: "manual", createdBy: staffId });
  if (!f) return null;
  if (id && f.kickoffAt.getTime() !== v.kickoffAt.getTime()) f.kickoffHistory.push({ from: f.kickoffAt, to: v.kickoffAt, at: now });
  f.set(fields);
  await f.save();
  await refreshSuppressed(now);

  const near = { $gte: new Date(v.kickoffAt.getTime() - 48 * 36e5), $lte: new Date(v.kickoffAt.getTime() + 48 * 36e5) };
  const twins = (await Fixture.find({ _id: { $ne: f._id }, kickoffAt: near, status: "scheduled" }).lean()).filter((o) => sameMatch(o, f));
  const title = `${fields.homeName} v ${fields.awayName}`;
  if (twins.some((t) => t.source === "manual")) return { note: `${title} is saved, but it was already on the list. If it’s a double, cancel one.` };
  if (twins.length) return { note: `${title} is saved. It replaces ${twins[0].homeName} v ${twins[0].awayName}, which was added automatically.` };
  return { note: `${title} is saved.` };
}

/** Cancel a hand-added match, or put it back. false = not one of those. */
export async function setCancelled(id: string, cancelled: boolean): Promise<boolean> {
  const r = await Fixture.updateOne({ _id: id, source: "manual" }, { $set: { status: cancelled ? "cancelled" : "scheduled" } });
  await refreshSuppressed();
  return r.matchedCount > 0;
}
