import { z } from "zod";
import type { FixtureDoc } from "@/models/Fixture";
import { venueConfig } from "../venue.config";

// The only file that knows about football-data.org. To change supplier, keep these two functions.

/** `fullName` is the feed's own name; `name` is what guests see. */
export type FeedTeam = { id: number; fullName: string; name: string; code?: string };
export type FeedFixture = {
  externalId: string;
  competition: { code: string; name: string };
  round: { stage?: string; matchday?: number };
  home: FeedTeam;
  away: FeedTeam;
  kickoffAt: Date;
  timeTbc: boolean;
  status: FixtureDoc["status"];
};

const team = z
  .object({ id: z.number(), name: z.string().min(1), tla: z.string().nullish() })
  .transform((t): FeedTeam => ({
    id: t.id,
    fullName: t.name,
    name: t.name.replace(/^(AFC|FC|CF) | (AFC|FC|CF)$/g, ""),
    code: t.tla?.length === 3 ? t.tla : undefined,
  }));
const matchSchema = z.object({
  id: z.number(),
  utcDate: z.string().datetime(),
  status: z.string(),
  stage: z.string().nullish(),
  matchday: z.number().nullish(),
  competition: z.object({ code: z.string(), name: z.string() }),
  homeTeam: team,
  awayTeam: team,
});
const STATUS: Record<string, FixtureDoc["status"]> = {
  POSTPONED: "postponed",
  SUSPENDED: "suspended",
  CANCELLED: "cancelled",
  FINISHED: "finished",
  AWARDED: "finished",
};

async function get(params: Record<string, string>): Promise<FeedFixture[]> {
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) throw new Error("FOOTBALL_DATA_TOKEN is not set");
  const res = await fetch(`https://api.football-data.org/v4/matches?${new URLSearchParams(params)}`, {
    headers: { "X-Auth-Token": token },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`football-data.org answered ${res.status}`);
  const { matches } = z.object({ matches: z.array(z.unknown()) }).parse(await res.json());
  return matches.flatMap((m) => {
    // Cup rounds that aren't drawn yet have no teams: skip them.
    const p = matchSchema.safeParse(m);
    if (!p.success) return [];
    const { id, utcDate, status, stage, matchday, competition: c, homeTeam, awayTeam } = p.data;
    return {
      externalId: `fd:${id}`,
      competition: { code: c.code, name: venueConfig.competitions[c.code] ?? c.name },
      round: { stage: stage?.slice(0, 40), matchday: matchday ?? undefined },
      home: homeTeam,
      away: awayTeam,
      kickoffAt: new Date(utcDate),
      // Midnight UTC means "no time yet". SCHEDULED alone doesn't: the Championship uses it for real times too.
      timeTbc: status === "SCHEDULED" && utcDate.slice(11, 16) === "00:00",
      status: STATUS[status] ?? "scheduled",
    };
  });
}

/** Matches from `from` up to, but not including, `to` (UTC dates). The feed allows 10 days at most. */
export const fetchFixtures = (from: string, to: string) =>
  get({ competitions: Object.keys(venueConfig.competitions).join(","), dateFrom: from, dateTo: to });

/** Look up single matches, wherever they've moved to. */
export const fetchFixturesById = (externalIds: string[]) => get({ ids: externalIds.map((id) => id.replace("fd:", "")).join(",") });
