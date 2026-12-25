import type { Types } from "mongoose";
import { Fixture, type FixtureDoc } from "@/models/Fixture";
import { Team, type TeamDoc } from "@/models/Team";

/** For a club that isn't in our list, `color` is null, and `code` is empty unless the feed gave one. */
export type MatchTeam = { code: string; shortName: string; color: string | null };
export type MatchInfo = { home: MatchTeam; away: MatchTeam; kickoffAt: string; competition: string };

type Sides = Pick<FixtureDoc, "homeTeamId" | "awayTeamId" | "homeName" | "awayName" | "homeCode" | "awayCode" | "kickoffAt" | "competition">;

/** A fixture as guests see it. */
export async function matchInfo(f: Sides): Promise<MatchInfo> {
  return toMatchInfo(f, await Team.find({ _id: { $in: [f.homeTeamId, f.awayTeamId].filter(Boolean) } }).lean());
}

/** The same, when the teams are already loaded. */
export function toMatchInfo(f: Sides, teams: (TeamDoc & { _id: unknown })[]): MatchInfo {
  const side = (id: unknown, name: string, code?: string | null): MatchTeam => {
    const t = teams.find((x) => String(x._id) === String(id));
    return t ? { code: t.code, shortName: t.shortName, color: t.colors?.primary ?? null } : { code: code ?? "", shortName: name, color: null };
  };
  return {
    home: side(f.homeTeamId, f.homeName, f.homeCode),
    away: side(f.awayTeamId, f.awayName, f.awayCode),
    kickoffAt: f.kickoffAt.toISOString(),
    competition: f.competition?.name ?? "",
  };
}

/** The next match for a team, or the next one on Crobar's screens. Caller must have called dbConnect(). */
export async function nextMatch(which: { teamId: Types.ObjectId } | { showing: true }, now = new Date()): Promise<MatchInfo | null> {
  const f = await Fixture.findOne({
    ...("teamId" in which ? { $or: [{ homeTeamId: which.teamId }, { awayTeamId: which.teamId }] } : { showing: true }),
    kickoffAt: { $gt: now },
    status: "scheduled",
    suppressed: { $ne: true },
    timeTbc: { $ne: true },
  })
    .sort({ kickoffAt: 1 })
    .lean();
  return f && matchInfo(f);
}
