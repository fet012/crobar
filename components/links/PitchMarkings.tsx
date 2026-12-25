import type { ReactNode } from "react";

// The links page is a pitch seen from above: kick off at the logo, scroll towards goal.
// Flat colours and chalk lines only, never a gradient wash. Crobar's own background pattern (globals.css)
// shows through the grass. Everything here is decoration, hidden from screen readers.

/** Chalk: cream, held back so text on top stays easy to read. */
const chalk = { fill: "none", stroke: "#F4EBD6", strokeWidth: 2 } as const;

/** Mown stripes across the page, and the touchlines down both sides. Put it first inside a `relative isolate` parent. */
export function PitchGrass() {
  return (
    <div aria-hidden="true" className="pitch-grass pointer-events-none absolute inset-0 -z-10">
      {/* They stop at the goal line, above the net. */}
      <div className="absolute bottom-[46px] left-1/2 top-0 w-[calc(100%-16px)] max-w-pitch -translate-x-1/2 border-x-2 border-cream/25" />
    </div>
  );
}

/** Halfway line and centre circle, with the logo on the centre spot. The line stops at the circle, so nothing crosses the logo. */
export function CentreCircle({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto h-[300px] w-[calc(100%-16px)] max-w-pitch">
      <div aria-hidden="true" className="absolute left-0 right-[calc(50%+118px)] top-[160px] h-0.5 bg-cream/25" />
      <div aria-hidden="true" className="absolute left-[calc(50%+118px)] right-0 top-[160px] h-0.5 bg-cream/25" />
      <svg aria-hidden="true" focusable="false" width="240" height="240" viewBox="0 0 240 240" className="absolute left-1/2 top-[41px] -translate-x-1/2 -rotate-90 opacity-30">
        {/* Painted once as the page opens. */}
        <circle cx="120" cy="120" r="118" pathLength="1" className="animate-chalk" strokeDasharray="1" {...chalk} />
      </svg>
      <div className="absolute inset-x-0 top-[101px] flex justify-center">{children}</div>
    </div>
  );
}

/** The goal end: the D, the penalty area with `children` inside it, the goal line and the net. */
export function GoalEnd({ children }: { children: ReactNode }) {
  return (
    <div className="relative mx-auto mt-16 w-[calc(100%-16px)] max-w-pitch">
      <svg aria-hidden="true" focusable="false" width="120" height="40" viewBox="0 0 120 40" className="mx-auto block opacity-25">
        <path d="M2 40A64 64 0 0 1 118 40" {...chalk} />
      </svg>
      <div className="mx-auto w-[82%] border-x-2 border-t-2 border-cream/25 px-5 pt-8 text-center">
        <span aria-hidden="true" className="mx-auto mb-6 block h-1.5 w-1.5 rounded-full bg-cream/40" />
        {children}
        {/* Six-yard box */}
        <div aria-hidden="true" className="mx-auto mt-8 h-10 w-[62%] border-x-2 border-t-2 border-cream/25" />
      </div>
      {/* Corner arcs, on the goal line */}
      <svg aria-hidden="true" focusable="false" width="18" height="18" className="absolute bottom-[46px] left-0 opacity-25">
        <path d="M0 1A17 17 0 0 1 17 18" {...chalk} />
      </svg>
      <svg aria-hidden="true" focusable="false" width="18" height="18" className="absolute bottom-[46px] right-0 opacity-25">
        <path d="M18 1A17 17 0 0 0 1 18" {...chalk} />
      </svg>
      <div aria-hidden="true" className="h-0.5 bg-cream/25" />
      {/* The net, behind the line */}
      <svg aria-hidden="true" focusable="false" viewBox="0 0 120 44" className="mx-auto block h-11 w-[120px] opacity-40">
        <defs>
          <pattern id="net" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0H8M0 0V8" fill="none" stroke="#F4EBD6" strokeWidth="1" />
          </pattern>
        </defs>
        <path d="M2 0V28L12 38H108L118 28V0" fill="url(#net)" stroke="#F4EBD6" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
