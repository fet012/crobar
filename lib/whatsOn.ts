import type { JerseyColors } from "@/components/jersey/types";
import { Fixture } from "@/models/Fixture";
import { Team } from "@/models/Team";
import { dbConnect } from "./db";
import { kitFor } from "./fixtures/kits";
import { toMatchInfo, type MatchInfo } from "./fixtures/next";
import { addDays, lagosDate } from "./lagos";
import { mainMatches } from "./mainMatches";
import { upcomingNights, type NightInfo } from "./nights";
import { venueConfig } from "./venue.config";
import { orNull } from "./withTimeout";

export const WHATS_ON_DAYS = 14;
/** A match stays on the page until about the final whistle. */
const MATCH_MS = 2 * 36e5;

export type WhatsOnMatch = MatchInfo & {
  id: string;
  /** Lagos day. */
  date: string;
  showing: boolean;
  /** Slugs of our teams in it, for "My team". */
  teams: string[];
  /** One of venueConfig.bigMatches: can be a poster (`lib/mainMatches.ts`). */
  big: boolean;
  /** Home and away shirt colours, for the poster. */
  kits: [JerseyColors, JerseyColors];
};
export type WhatsOn = { today: string; matches: WhatsOnMatch[]; nights: NightInfo[] };

async function getMatches(now: Date, today: string): Promise<WhatsOnMatch[]> {
  const [fixtures, teams] = await Promise.all([
    Fixture.find({
      kickoffAt: { $gt: new Date(now.getTime() - MATCH_MS) },
      lagosDate: { $gte: today, $lte: addDays(today, WHATS_ON_DAYS - 1) },
      status: "scheduled",
      suppressed: { $ne: true },
      timeTbc: { $ne: true },
    })
      .sort({ kickoffAt: 1, _id: 1 })
      .lean(),
    Team.find().lean(),
  ]);
  const byId = new Map(teams.map((t) => [String(t._id), t]));
  const kit = (id: unknown, name: string) => byId.get(String(id))?.colors ?? kitFor(name);
  const { bigMatches } = venueConfig;
  return fixtures.map((f) => {
    const slugs = [f.homeTeamId, f.awayTeamId].flatMap((id) => byId.get(String(id))?.slug ?? []);
    return {
      ...toMatchInfo(f, teams),
      id: String(f._id),
      date: f.lagosDate!,
      showing: !!f.showing,
      teams: slugs,
      big: bigMatches.competitions.includes(f.competition?.code ?? "") || slugs.some((s) => bigMatches.teams.includes(s)),
      kits: [kit(f.homeTeamId, f.homeName), kit(f.awayTeamId, f.awayName)],
    };
  });
}

/** Matches and Nights for the next two weeks. Caller must have called dbConnect(). */
export async function getWhatsOn(now = new Date()): Promise<WhatsOn> {
  const today = lagosDate(now);
  const [matches, nights] = await Promise.all([getMatches(now, today), upcomingNights(today, WHATS_ON_DAYS)]);
  return { today, matches, nights };
}

/** The weekend's main matches, for the links page, which streams them in after everything else. */
export const loadMainMatches = () =>
  orNull(async () => {
    await dbConnect();
    const now = new Date();
    const today = lagosDate(now);
    return mainMatches(await getMatches(now, today), today);
  }, 6000);

/** null when the database is slow or missing: the page then says so. */
export const loadWhatsOn = () =>
  orNull(async () => {
    await dbConnect();
    return getWhatsOn();
  }, 6000);
