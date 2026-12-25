import type { Types } from "mongoose";
import { Fixture } from "@/models/Fixture";
import { Team } from "@/models/Team";
import { isWithinOpeningHours, lagosDate } from "./lagos";
import { memberByDevice } from "./memberDevice";
import { venueConfig } from "./venue.config";
import { recordVisit } from "./visits";

/** `code` is empty and `color` null for a club that isn't in our team list. */
type FixtureTeam = { code: string; shortName: string; color: string | null };

export type CheckInResponse = {
  firstName: string;
  /** "closed" = outside opening hours: greeted, but no visit. */
  visit: "logged" | "already" | "closed";
  visitCount: number;
  /** Their team's match today, if there is one. */
  fixture: { home: FixtureTeam; away: FixtureTeam; kickoffAt: string; competition: string } | null;
};

/** Greet a returning device and log today's visit. null = unknown token. Caller must have called dbConnect(). */
export async function checkIn(
  token: unknown,
  now = new Date(),
  hours: { open: string; close: string } | null = venueConfig.openingHours,
): Promise<CheckInResponse | null> {
  const member = await memberByDevice(token, now);
  if (!member) return null;

  const open = isWithinOpeningHours(hours, now);
  const [newCount, fixture] = await Promise.all([
    open ? recordVisit(member._id, now, "token") : null,
    todaysFixture(member.teamId, now),
  ]);
  return {
    firstName: member.firstName,
    visit: !open ? "closed" : newCount === null ? "already" : "logged",
    visitCount: newCount ?? member.visitCount ?? 0,
    fixture,
  };
}

async function todaysFixture(teamId: Types.ObjectId, now: Date): Promise<CheckInResponse["fixture"]> {
  const f = await Fixture.findOne({
    $or: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
    lagosDate: lagosDate(now),
    status: "scheduled",
    suppressed: false,
  })
    .sort({ kickoffAt: 1 })
    .lean();
  if (!f) return null;

  const teams = await Team.find({ _id: { $in: [f.homeTeamId, f.awayTeamId].filter(Boolean) } }).lean();
  const side = (id: unknown, name: string): FixtureTeam => {
    const t = teams.find((x) => String(x._id) === String(id));
    return t ? { code: t.code, shortName: t.shortName, color: t.colors?.primary ?? null } : { code: "", shortName: name, color: null };
  };
  return {
    home: side(f.homeTeamId, f.homeName),
    away: side(f.awayTeamId, f.awayName),
    kickoffAt: f.kickoffAt.toISOString(),
    competition: f.competition?.name ?? "",
  };
}
