import type { ReactNode } from "react";
import Link from "next/link";
import { IconChevron } from "./icons";

type Props = {
  /** A link, or a button when `onClick` is given instead. */
  href?: string;
  onClick?: () => void;
  icon: ReactNode;
  label: string;
  /** Optional second line in sage. */
  hint?: string;
  /** Makes the row inactive (not a link or button) and shows this in place of the chevron. */
  unavailable?: string;
  /**
   * "static": a plain <a> with no prefetch. Required for /menu/ (an Apache folder, not a route)
   * and for external links. "app": next/link for routes inside this app.
   */
  kind?: "static" | "app" | "external";
};

/**
 * A link row: no box, 1 px `line` hairlines between rows (the parent <ul> draws them),
 * 24 px gold icon, 17 px Jost 500 label, sage chevron. At least 56 px tall.
 */
export function LinkRow({ href = "", onClick, icon, label, hint, unavailable, kind = "app" }: Props) {
  if (unavailable) {
    return (
      <div className="flex min-h-[60px] items-center gap-4 py-3">
        <span className="shrink-0 text-sage">{icon}</span>
        <span className="min-w-0 flex-1 text-[17px] font-medium leading-tight text-sage">{label}</span>
        <span className="shrink-0 rounded-full border border-line px-3 py-1 text-small text-cream">{unavailable}</span>
      </div>
    );
  }
  const inner = (
    <>
      <span className="shrink-0 text-gold">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-medium leading-tight text-cream">{label}</span>
        {hint ? <span className="mt-0.5 block text-small text-sage">{hint}</span> : null}
      </span>
      <IconChevron className="shrink-0 text-sage transition-transform duration-150 ease-crobar group-hover:translate-x-0.5" />
    </>
  );
  const cls = "group flex min-h-[60px] items-center gap-4 py-3 outline-offset-2 hover:bg-turf-2/60 -mx-2 px-2";

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-haspopup="dialog" className={`${cls} w-[calc(100%+1rem)] text-left`}>
        {inner}
      </button>
    );
  }
  if (kind === "app") {
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <a
      href={href}
      className={cls}
      {...(kind === "external" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {inner}
    </a>
  );
}
