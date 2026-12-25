import { formatDay, formatKickoff, lagosDate } from "@/lib/lagos";

export type StripTeam = { code: string; shortName: string; color: string | null };
export type StripFixture = {
  home: StripTeam;
  away: StripTeam;
  kickoffAt: Date;
  competition: string;
};

/** Bar colour (`sage`) for a club that isn't in our team list. */
const NO_COLOR = "#AEBFB2";

/** Use the 3-letter code; fall back to the short name when there's no code. */
function label(t: StripTeam) {
  return t.code || t.shortName;
}

/** A 3-letter code is never cut short; a long name is. */
const nameCls = (t: StripTeam) => (label(t).length <= 3 ? "shrink-0" : "truncate");

/** `ARS v CHE` between the two team colours. Hidden from screen readers: say the full names beside it. */
export function Versus({ home, away }: { home: StripTeam; away: StripTeam }) {
  return (
    <p className="flex items-center gap-2.5 font-display text-score font-extrabold tabular-nums text-cream" aria-hidden="true">
      <span className="h-7 w-1 shrink-0" style={{ backgroundColor: home.color ?? NO_COLOR }} />
      <span className={nameCls(home)}>{label(home)}</span>
      <span className="px-1 text-sage">v</span>
      <span className={nameCls(away)}>{label(away)}</span>
      <span className="h-7 w-1 shrink-0" style={{ backgroundColor: away.color ?? NO_COLOR }} />
    </p>
  );
}

/**
 * Motif 2 (brief §3.2): full-bleed pitch-deep band, square corners, the next screened match.
 * `ARS v CHE` in Big Shoulders 800 cream, kick-off in gold, competition in sage Jost 14.
 * Team colours appear only as the 4 px bars beside the names (motif 5).
 */
export function ScoreboardStrip({
  fixture,
  label: intro = "Next match on the screens",
  now = new Date(),
}: {
  fixture: StripFixture;
  /** Spoken before the match by screen readers. */
  label?: string;
  now?: Date;
}) {
  const { home, away, kickoffAt, competition } = fixture;
  const today = lagosDate(now) === lagosDate(kickoffAt);
  const when = today ? "Today" : formatDay(kickoffAt);
  const time = formatKickoff(kickoffAt);

  return (
    <section
      aria-label={`${intro}: ${home.shortName} v ${away.shortName}, ${when} at ${time} Lagos time, ${competition}`}
      className="relative bg-pitch-deep"
    >
      <div className="mx-auto flex max-w-links items-center justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <Versus home={home} away={away} />
          <p className="mt-1.5 truncate text-small text-sage" aria-hidden="true">
            {competition}
          </p>
        </div>
        <div className="shrink-0 text-right" aria-hidden="true">
          <p className="font-display text-score font-extrabold uppercase tabular-nums text-gold">{time}</p>
          <p className="mt-1.5 text-small text-sage">{when}</p>
        </div>
      </div>
    </section>
  );
}
