import Image from "next/image";
import { dayLabel } from "@/lib/lagos";
import { nightWhen, type NightInfo } from "@/lib/nights";

/** Motif 4 (brief §3.2): the 15 reds, racked. Between the matches and the Nights. */
export function RackDivider() {
  const balls = [1, 2, 3, 4, 5].flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ x: 48 + (i - row / 2) * 17, y: 10 + row * 14.7 })));
  return (
    <svg aria-hidden="true" focusable="false" width="96" height="80" viewBox="0 0 96 80" className="mx-auto my-14 block">
      <g fill="none" stroke="#2D5641" strokeWidth="1.5">
        {balls.map(({ x, y }) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="8" />
        ))}
      </g>
    </svg>
  );
}

/** Each Night once, on its next date, with its other dates below. */
export function NightList({ nights, today }: { nights: NightInfo[]; today: string }) {
  return (
    <ul className="mt-6 space-y-10">
      {nights.map((n) => {
        const [next, ...later] = n.dates;
        return (
          <li key={n.id} className="flex gap-4">
            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream font-display text-[22px] font-extrabold leading-none tabular-nums text-pitch">
              {Number(next.slice(-2))}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-h2 font-extrabold text-cream [overflow-wrap:anywhere]">{n.title}</h3>
              <p className="mt-1 text-body font-medium text-gold">{nightWhen(n, next, today)}</p>
              {n.description ? <p className="mt-1 text-body text-cream/90 [overflow-wrap:anywhere]">{n.description}</p> : null}
              {later.length ? <p className="mt-1 text-small text-sage">Also {later.map((d) => dayLabel(d, today)).join(", ")}</p> : null}
              {n.image ? <Image src={n.image} alt="" width={800} height={800} className="mt-4 aspect-square w-full max-w-[280px] rounded-panel object-cover" /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
