import type { Types } from "mongoose";
import { Fixture } from "@/models/Fixture";
import { matchInfo, type MatchInfo } from "./fixtures/next";
import { isWithinOpeningHours, lagosDate } from "./lagos";
import { memberByDevice } from "./memberDevice";
import { venueConfig } from "./venue.config";
import { recordVisit } from "./visits";

export type CheckInResponse = {
  firstName: string;
  /** "closed" = outside opening hours: greeted, but no visit. */
  visit: "logged" | "already" | "closed";
  visitCount: number;
  /** false = joined from home and hasn't chosen a jersey yet, so offer it now they're here. */
  jersey: boolean;
  /** Their team's match today, if there is one. */
  fixture: MatchInfo | null;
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
    jersey: !!member.shirt?.name,
    fixture,
  };
}

async function todaysFixture(teamId: Types.ObjectId, now: Date): Promise<MatchInfo | null> {
  const f = await Fixture.findOne({
    $or: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
    lagosDate: lagosDate(now),
    status: "scheduled",
    suppressed: false,
    timeTbc: { $ne: true },
  })
    .sort({ kickoffAt: 1 })
    .lean();
  return f && matchInfo(f);
}
