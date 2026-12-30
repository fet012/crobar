"use client";

import { useEffect, useRef } from "react";
import type { MemberVisit, VisitRow } from "@/lib/admin/visits";
import { aH1, aH2 } from "@/lib/adminUi";
import { useAdminData } from "./api";
import { dateTime, Notice, people } from "./bits";

export const METHOD = { join: "Joined", token: "QR scan", staff: "Staff" };

export const ordinal = (n: number) => {
  const suffix = { one: "st", two: "nd", few: "rd", other: "th" } as Record<string, string>;
  return `${n}${suffix[new Intl.PluralRules("en", { type: "ordinal" }).select(n)]}`;
};

/** Every visit one member has made, newest first. */
export function VisitHistory({ memberId }: { memberId: string }) {
  const { data, error } = useAdminData<{ visits: MemberVisit[] }>(`visits?memberId=${memberId}`);
  if (error) return <Notice bad>{error}</Notice>;
  if (!data) return <p className="text-body text-line">Loading visits…</p>;
  return (
    <section aria-labelledby="history-title">
      <h3 id="history-title" className={aH2}>
        {data.visits.length ? people(data.visits.length, "visit") : "No visits yet"}
      </h3>
      {data.visits.length ? (
        <ol tabIndex={0} aria-labelledby="history-title" className="mt-2 max-h-[280px] divide-y divide-line/20 overflow-y-auto border-y border-line/20">
          {data.visits.map((v) => (
            <li key={v.id} className="flex items-baseline justify-between gap-3 py-2 text-body">
              <span className="tabular-nums">{dateTime(v.at)}</span>
              <span className="shrink-0 text-small text-line">
                {ordinal(v.nth)} visit, {METHOD[v.method]}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/** Opened from the Visits list. */
export function VisitHistoryDialog({ visit: v, onClose }: { visit: VisitRow; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="visitor-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto w-[calc(100%-32px)] max-w-[480px] rounded-panel bg-white p-0 text-pitch backdrop:bg-pitch-deep/70"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="visitor-title" className={`${aH1} [overflow-wrap:anywhere]`}>
            {v.name}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} className="-mr-2 -mt-2 h-11 shrink-0 px-2 text-body font-medium underline underline-offset-4">
            Close
          </button>
        </div>
        <p className="mb-4 mt-1 text-body">
          <span className="font-semibold tabular-nums">{v.phone}</span>
          {v.team ? `, ${v.team}` : null}
        </p>
        <VisitHistory memberId={v.memberId} />
      </div>
    </dialog>
  );
}
