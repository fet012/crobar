import { addDays, weekdayOf } from "./lagos";
import { venueConfig } from "./venue.config";
import type { WhatsOnMatch } from "./whatsOn";

/** The few matches we lead with. Everything else is behind "See more". */
export type MainMatches = { today: string; /** false = nothing big this weekend, so these are the next ones. */ weekend: boolean; matches: WhatsOnMatch[] };

export const MAX_MAIN = 6;
const NEXT_UP = 4;

/** Friday to Sunday: this weekend's, or the one we're in. */
export function weekendOf(today: string): { from: string; to: string } {
  const day = weekdayOf(today); // 0 = Sunday
  const to = addDays(today, (7 - day) % 7);
  return { from: addDays(to, -2), to };
}

/** Matches staff ticked for the big screen come first, then the headline teams, then the other big ones. */
function weight(m: WhatsOnMatch): number {
  const { headliners } = venueConfig.bigMatches;
  return (m.showing ? 100 : 0) + m.teams.filter((t) => headliners.includes(t)).length * 10 + m.teams.length;
}

/** `matches` must be in kick-off order; the answer is too. */
export function mainMatches(matches: WhatsOnMatch[], today: string): MainMatches {
  const { from, to } = weekendOf(today);
  const big = matches.filter((m) => m.big || m.showing);
  const thisWeekend = big.filter((m) => m.date >= from && m.date <= to);
  const best = new Set([...thisWeekend].sort((a, b) => weight(b) - weight(a)).slice(0, MAX_MAIN));
  return best.size
    ? { today, weekend: true, matches: thisWeekend.filter((m) => best.has(m)) }
    : { today, weekend: false, matches: big.slice(0, NEXT_UP) };
}
