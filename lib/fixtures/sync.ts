import { Fixture } from "@/models/Fixture";
import { Team } from "@/models/Team";
import { isDuplicateKey } from "../db";
import { lagosDate } from "../lagos";
import { venueConfig } from "../venue.config";
import { fetchFixtures, fetchFixturesById, type FeedTeam } from "./feed";
import { refreshSuppressed, teamFinder } from "./match";

export type SyncResult = { fetched: number; kept: number; created: number; updated: number; moved: number };

const DAY = 864e5;

/**
 * Copy the next 14 days of our teams' matches, and every Champions League match, from the feed. Safe to run at any time, or twice at once.
 * Fetches everything before writing, so a feed failure changes nothing. Caller must have called dbConnect().
 */
export async function syncFixtures(now = new Date()): Promise<SyncResult> {
  const utcDay = (d: number) => new Date(now.getTime() + d * DAY).toISOString().slice(0, 10);
  // From yesterday, to pick up final whistles. Two requests, because the feed allows 10 days in each.
  const [from, middle, to] = [utcDay(-1), utcDay(7), utcDay(15)];
  const pages = await Promise.all([fetchFixtures(from, middle), fetchFixtures(middle, to)]);
  const fetched = new Map(pages.flat().map((f) => [f.externalId, f]));

  // A match moved outside these dates vanishes from the answer, so ask where it went.
  const gone = await Fixture.find(
    {
      source: "feed",
      status: "scheduled",
      externalId: { $nin: Array.from(fetched.keys()) },
      kickoffAt: { $gte: new Date(`${from}T00:00:00Z`), $lt: new Date(`${to}T00:00:00Z`) },
    },
    { externalId: 1 },
  ).lean();
  if (gone.length) for (const f of await fetchFixturesById(gone.map((g) => g.externalId!))) fetched.set(f.externalId, f);

  const { teams, byName } = await teamFinder();
  const byFeedId = new Map(teams.flatMap((t) => (t.externalIds?.footballData ? [[t.externalIds.footballData, t] as const] : [])));
  /** Our team for a feed team. The first time, it's recognised by name and linked by id from then on. */
  const ours = async ({ id, fullName }: FeedTeam) => {
    const known = byFeedId.get(id);
    if (known) return known;
    const t = byName(fullName);
    if (!t || t.externalIds?.footballData) return undefined;
    await Team.updateOne({ _id: t._id }, { $set: { "externalIds.footballData": id } });
    byFeedId.set(id, t);
    return t;
  };

  const result: SyncResult = { fetched: fetched.size, kept: 0, created: 0, updated: 0, moved: 0 };
  const stored = new Map(
    (await Fixture.find({ externalId: { $in: Array.from(fetched.keys()) } }).lean()).map((f) => [f.externalId, f]),
  );
  for (const f of Array.from(fetched.values())) {
    const [home, away] = [await ours(f.home), await ours(f.away)];
    if (!home && !away && !venueConfig.bigMatches.competitions.includes(f.competition.code)) continue;
    result.kept++;
    const fields = {
      competition: f.competition,
      round: f.round,
      homeTeamId: home?._id ?? null,
      awayTeamId: away?._id ?? null,
      homeName: (home?.shortName ?? f.home.name).slice(0, 80),
      awayName: (away?.shortName ?? f.away.name).slice(0, 80),
      homeCode: f.home.code,
      awayCode: f.away.code,
      kickoffAt: f.kickoffAt,
      lagosDate: lagosDate(f.kickoffAt),
      timeTbc: f.timeTbc,
      status: f.status,
    };
    const old = stored.get(f.externalId);
    if (!old) {
      try {
        await Fixture.create({ source: "feed", externalId: f.externalId, ...fields, lastSyncedAt: now });
        result.created++;
      } catch (e) {
        if (!isDuplicateKey(e)) throw e; // another sync just added it
      }
      continue;
    }
    const moved = old.kickoffAt.getTime() !== f.kickoffAt.getTime();
    const changed =
      moved ||
      (["homeTeamId", "awayTeamId", "homeName", "awayName", "homeCode", "awayCode", "timeTbc", "status"] as const).some((k) => String(old[k] ?? null) !== String(fields[k])) ||
      old.competition?.name !== f.competition.name ||
      (old.round?.stage ?? null) !== (f.round.stage ?? null) ||
      (old.round?.matchday ?? null) !== (f.round.matchday ?? null);
    // Matching on the old kick-off means two syncs at once record a move only once.
    const r = await Fixture.updateOne(
      { _id: old._id, kickoffAt: old.kickoffAt },
      {
        $set: { ...fields, lastSyncedAt: now },
        ...(moved ? { $push: { kickoffHistory: { from: old.kickoffAt, to: f.kickoffAt, at: now } } } : {}),
      },
    );
    if (changed && r.modifiedCount) {
      result.updated++;
      if (moved) result.moved++;
    }
  }
  await refreshSuppressed(now);
  return result;
}
