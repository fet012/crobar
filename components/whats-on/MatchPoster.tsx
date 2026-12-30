import { Jersey } from "@/components/jersey/Jersey";
import { dayLabel, formatKickoff } from "@/lib/lagos";
import type { WhatsOnMatch } from "@/lib/whatsOn";

/** Big matches: the two clubs' shirts face to face over the centre circle. Colours only, no crests or players. */
export function MatchPoster({ m, today }: { m: WhatsOnMatch; /** Set to print the day too, where no heading gives it. */ today?: string }) {
  const side = (i: 0 | 1) => (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <Jersey blank colors={m.kits[i]} className={`h-[132px] w-auto ${i ? "rotate-6" : "-rotate-6"}`} />
      <p className="mt-3 text-center font-display text-[22px] font-extrabold leading-none text-cream [overflow-wrap:anywhere]">{(i ? m.away : m.home).shortName}</p>
    </div>
  );
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-panel bg-pitch-deep px-4 pb-4 pt-5">
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[172px] w-full" viewBox="0 0 320 172" preserveAspectRatio="xMidYMid slice">
        <g fill="none" stroke="#2D5641" strokeWidth="1.5">
          <circle cx="160" cy="86" r="62" />
          <path d="M160 -40V240" />
        </g>
      </svg>
      <div className="relative flex flex-1 items-start gap-6">
        {side(0)}
        <span className="absolute left-1/2 top-[48px] -translate-x-1/2 font-display text-score font-black text-cream">
          <span aria-hidden="true">v</span>
          <span className="sr-only">versus</span>
        </span>
        {side(1)}
      </div>
      <div className="relative mt-4 flex items-end justify-between gap-4 border-t border-line pt-3">
        <div className="min-w-0 text-small text-sage">
          {today ? <p className="font-medium text-cream">{dayLabel(m.date, today)}</p> : null}
          <p>{m.round ? `${m.competition}, ${m.round}` : m.competition}</p>
          {m.showing ? <p className="font-medium text-cream">On the big screen</p> : null}
        </div>
        <p className="shrink-0 font-display text-score font-extrabold uppercase tabular-nums text-gold">{formatKickoff(new Date(m.kickoffAt))}</p>
      </div>
    </article>
  );
}
