import { venueConfig } from "./venue.config";
import type { WhatsOnMatch } from "./whatsOn";

/** One competition's current matchweek. `title` is "Premier League, Matchweek 18". */
export type MatchRound = { title: string; matches: WhatsOnMatch[] };
export type MainMatches = {
  today: string;
  /** Posters, one group per competition: any with Real Madrid or Barcelona first, then the soonest. */
  rounds: MatchRound[];
  /** The rest of those matchweeks, behind "See more". */
  others: WhatsOnMatch[];
};

/** Real Madrid and Barcelona lead, then kick-off order. */
const leads = (m: WhatsOnMatch) => m.teams.some((t) => venueConfig.bigMatches.first.includes(t));
export const leadersFirst = (a: WhatsOnMatch, b: WhatsOnMatch) => Number(leads(b)) - Number(leads(a)) || a.kickoffAt.localeCompare(b.kickoffAt);

/** Posters for a Champions League round with none of the big teams in it. */
const MAX_NEUTRAL = 6;

/**
 * Only the current matchweek of each competition; the next appears when it's over. Every match with a big team
 * is a poster, never cut short: a missed one costs the bar a night. `matches` must be in kick-off order.
 */
export function mainMatches(matches: WhatsOnMatch[], today: string): MainMatches {
  const current = matches.filter((m) => m.current);
  const byCompetition = new Map<string, WhatsOnMatch[]>();
  for (const m of current) byCompetition.set(m.competition, [...(byCompetition.get(m.competition) ?? []), m]);

  const { teams } = venueConfig.bigMatches;
  const rounds: MatchRound[] = [];
  byCompetition.forEach((list, competition) => {
    const named = list.filter((m) => m.showing || m.teams.some((t) => teams.includes(t)));
    const posters = named.length ? named : list.filter((m) => m.big).slice(0, MAX_NEUTRAL);
    if (!posters.length) return;
    // A match moved from another matchweek doesn't rename this one.
    const count = new Map<string, number>();
    for (const m of list) if (m.round) count.set(m.round, (count.get(m.round) ?? 0) + 1);
    const round = Array.from(count).sort((a, b) => b[1] - a[1])[0]?.[0];
    rounds.push({ title: round ? `${competition}, ${round}` : competition, matches: [...posters].sort(leadersFirst) });
  });
  const hasLeader = (r: MatchRound) => Number(r.matches.some(leads));
  rounds.sort((a, b) => hasLeader(b) - hasLeader(a)); // stable, so the rest stay soonest first
  const shown = new Set(rounds.flatMap((r) => r.matches.map((m) => m.id)));
  return { today, rounds, others: current.filter((m) => !shown.has(m.id)) };
}
