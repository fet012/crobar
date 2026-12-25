import { Fixture } from "@/models/Fixture";
import { Team } from "@/models/Team";

/** "Atlético Madrid" and " atletico  madrid " compare equal. */
export const plainName = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Finds one of our teams by any name it goes by. */
export async function teamFinder() {
  const teams = await Team.find({ active: true }).lean();
  const byName = new Map(teams.flatMap((t) => [t.name, t.shortName, ...t.aliases].map((n) => [plainName(n), t] as const)));
  return { teams, byName: (name: string) => byName.get(plainName(name)) };
}

type Sides = { homeTeamId?: unknown; awayTeamId?: unknown; homeName: string; awayName: string };
const names = (f: Sides) => [plainName(f.homeName), plainName(f.awayName)].sort().join("|");
const ourTeams = (f: Sides) => [f.homeTeamId, f.awayTeamId].filter(Boolean).map(String);

/**
 * The same match entered twice: within 36 hours, with one of our teams in both, or the same two names.
 * One shared team is enough. No club plays twice in 36 hours, and staff may type "Wolves" where the feed
 * says "Wolverhampton Wanderers FC".
 */
export const sameMatch = (a: Sides & { kickoffAt: Date }, b: Sides & { kickoffAt: Date }) =>
  Math.abs(a.kickoffAt.getTime() - b.kickoffAt.getTime()) <= 36 * 36e5 &&
  (ourTeams(a).some((t) => ourTeams(b).includes(t)) || names(a) === names(b));

/** Hide feed matches that staff also added by hand, and bring back any whose hand-added twin is gone. */
export async function refreshSuppressed(now = new Date()): Promise<void> {
  const since = { kickoffAt: { $gte: new Date(now.getTime() - 48 * 36e5) } };
  const [manual, feed] = await Promise.all([
    Fixture.find({ ...since, source: "manual", status: "scheduled" }).lean(),
    Fixture.find({ ...since, source: "feed" }).lean(),
  ]);
  for (const f of feed) {
    const suppressed = manual.some((m) => sameMatch(m, f));
    if (suppressed !== !!f.suppressed) await Fixture.updateOne({ _id: f._id }, { $set: { suppressed } });
  }
}
