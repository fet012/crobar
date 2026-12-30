// Which matchweek each competition is in. Guests see one at a time (owner, 29 Dec 2026).

/** A match stays on the page until about the final whistle. */
export const MATCH_MS = 2 * 36e5;
/** Matches of one round are played within a few days. A bigger gap means a moved match, or a second leg. */
const GAP_MS = 4 * 864e5;
/** Fewer than this is a stray, moved match, unless the competition has nothing bigger coming up. */
const REAL_ROUND = 3;

const STAGES: Record<string, string> = {
  PLAYOFFS: "Play-offs",
  LAST_16: "Last 16",
  QUARTER_FINALS: "Quarter-finals",
  SEMI_FINALS: "Semi-finals",
  FINAL: "Final",
};
type Round = { stage?: string | null; matchday?: number | null };

/** "Matchweek 18", "Matchday 7" in the Champions League, "Quarter-finals", or null if the feed doesn't say. */
export function roundLabel(code: string | null | undefined, r: Round | null | undefined): string | null {
  if (r?.stage && STAGES[r.stage]) return STAGES[r.stage];
  if (!r?.matchday) return null;
  return `${code === "CL" ? "Matchday" : "Matchweek"} ${r.matchday}`;
}

type Played = { competition?: { name: string } | null; round?: Round | null; kickoffAt: Date };
/** By name, so a match staff add by hand joins the feed's competition. */
export const competitionKey = (f: Pick<Played, "competition">) => (f.competition?.name ?? "").trim().toLowerCase();

/**
 * When each competition's current round ends (its last kick-off). Show everything up to then: a match moved
 * from another round is included if it's played by that time, so nothing coming up sooner is ever hidden.
 * `fixtures` needs the last few days too, to recognise a round that's nearly over.
 */
export function roundEnds(fixtures: Played[], now: Date): Map<string, number> {
  const groups = new Map<string, { last: number; size: number }[]>();
  const open = new Map<string, { last: number; size: number }>();
  for (const f of [...fixtures].sort((a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime())) {
    const at = f.kickoffAt.getTime();
    const comp = competitionKey(f);
    const key = `${comp}|${f.round?.stage ?? ""}|${f.round?.matchday ?? ""}`;
    let g = open.get(key);
    if (!g || at - g.last > GAP_MS) {
      g = { last: at, size: 0 };
      open.set(key, g);
      groups.set(comp, [...(groups.get(comp) ?? []), g]);
    }
    g.last = at;
    g.size++;
  }
  const ends = new Map<string, number>();
  groups.forEach((list, comp) => {
    const ahead = list.filter((g) => g.last > now.getTime() - MATCH_MS); // in order of first kick-off
    const current = ahead.find((g) => g.size >= REAL_ROUND) ?? ahead[0];
    if (current) ends.set(comp, current.last);
  });
  return ends;
}
