"use client";

import { useState } from "react";
import type { VisitRow, VisitsResponse } from "@/lib/admin/visits";
import { aH1, aH2, aSecondary, aTd, aTh } from "@/lib/adminUi";
import type { Range } from "@/lib/dateRange";
import { useAdminData } from "./api";
import { dateTime, Notice, Pager, people } from "./bits";
import { METHOD, ordinal, VisitHistoryDialog } from "./VisitHistory";

const RANGES: [Range, string][] = [["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 days"], ["30d", "30 days"], ["all", "All"]];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function VisitsTab() {
  const [range, setRange] = useState<Range>("7d");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<VisitRow | null>(null);
  const { data, error, loading, reload } = useAdminData<VisitsResponse>(`visits?range=${range}&page=${page}`);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={aH1}>Visits</h1>
        {data?.total ? (
          <a href={`/api/admin/export?kind=visits&range=${range}`} className={aSecondary}>
            Download {people(data.total, "visit")} (CSV)
          </a>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {RANGES.map(([r, label]) => (
          <button
            key={r}
            type="button"
            aria-pressed={range === r}
            onClick={() => {
              setRange(r);
              setPage(1);
            }}
            className={`h-11 rounded-full border px-4 text-body font-medium ${range === r ? "border-pitch bg-pitch text-cream" : "border-line/50 text-pitch hover:border-pitch"}`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={reload} className="h-11 px-2 text-body font-medium underline underline-offset-4">
          Refresh
        </button>
      </div>

      {error ? (
        <div className="mt-5" role="alert">
          <Notice bad>{error}</Notice>
        </div>
      ) : null}
      {data ? (
        <div className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
          <Summary data={data} />
          <section aria-label="Visit list" className="mt-10">
            <h2 className={aH2}>{people(data.total, "visit")}</h2>
            {data.rows.length ? (
              <table className="mt-3 w-full border-collapse">
                <thead className="border-b border-line/40">
                  <tr>
                    <th className={aTh}>When</th>
                    <th className={aTh}>Name</th>
                    <th className={`${aTh} hidden sm:table-cell`}>Phone</th>
                    <th className={`${aTh} hidden md:table-cell`}>Team</th>
                    <th className={aTh}>Visit</th>
                    <th className={`${aTh} hidden sm:table-cell`}>How</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/20">
                  {data.rows.map((v) => (
                    <tr key={v.id} className="hover:bg-cream/40">
                      <td className={`${aTd} tabular-nums`}>{dateTime(v.at)}</td>
                      <td className={`${aTd} [overflow-wrap:anywhere]`}>
                        <button type="button" onClick={() => setSelected(v)} className="min-h-[32px] text-left font-medium underline decoration-line/40 underline-offset-4 hover:decoration-pitch">
                          {v.name}
                        </button>
                      </td>
                      <td className={`${aTd} hidden whitespace-nowrap font-semibold tabular-nums sm:table-cell`}>{v.phone}</td>
                      <td className={`${aTd} hidden md:table-cell`}>{v.team}</td>
                      <td className={`${aTd} whitespace-nowrap`}>{ordinal(v.nth)}</td>
                      <td className={`${aTd} hidden whitespace-nowrap sm:table-cell`}>{METHOD[v.method]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-3 text-body text-line">No visits in this period.</p>
            )}
            <Pager page={page} pages={data.pages} onPage={setPage} />
          </section>
        </div>
      ) : !error ? (
        <p className="mt-8 text-body text-line">Loading visits…</p>
      ) : null}
      {selected ? <VisitHistoryDialog visit={selected} onClose={() => setSelected(null)} /> : null}
    </>
  );
}

/** Match days against quiet days. The chart is a table: bars for the shape, columns for the exact numbers. */
function Summary({ data: { match, quiet, weekdays } }: { data: VisitsResponse }) {
  const max = Math.max(1, ...weekdays.map((d) => d.match + d.quiet));
  const average = (s: { visits: number; days: number }) => (s.days ? (s.visits / s.days).toFixed(1).replace(/\.0$/, "") : "0");
  const tile = (label: string, s: { visits: number; days: number }) => (
    <div>
      <p className="text-body text-line">{label}</p>
      <p className="font-display text-[40px] font-extrabold leading-tight text-pitch">{s.days ? average(s) : "–"}</p>
      <p className="text-small text-line">{s.days ? `${people(s.visits, "visit")} over ${people(s.days, "day")}` : "None in this period"}</p>
    </div>
  );
  return (
    <section aria-labelledby="split-title" className="mt-8 max-w-[640px]">
      <h2 id="split-title" className={aH2}>
        Visits per day
      </h2>
      <div className="mt-3 flex flex-wrap gap-x-12 gap-y-4">
        {tile("Match days", match)}
        {tile("Quiet days", quiet)}
      </div>
      {match.days === 0 ? <p className="mt-3 text-small text-line">Every day counts as quiet until matches are added.</p> : null}
      <table className="mt-6 w-full border-collapse text-small text-pitch">
        <caption className="pb-2 text-left text-body font-medium">Visits by weekday</caption>
        <thead>
          <tr className="border-b border-line/40">
            <th className="py-2 text-left font-medium text-line">Day</th>
            <td className="w-1/2" />
            <th className="px-2 py-2 text-right font-medium text-line">
              <span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[2px] bg-chart-match" />
              Match
            </th>
            <th className="py-2 pl-2 text-right font-medium text-line">
              <span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[2px] bg-chart-quiet" />
              Quiet
            </th>
          </tr>
        </thead>
        <tbody>
          {weekdays.map((d, i) => (
            <tr key={WEEKDAYS[i]} className="hover:bg-cream/40">
              <th className="py-2 pr-3 text-left font-normal">{WEEKDAYS[i]}</th>
              <td aria-hidden="true">
                <span className="flex h-4 gap-[2px]">
                  {d.match ? <span className={`bg-chart-match ${d.quiet ? "" : "rounded-r-[4px]"}`} style={{ width: `${(d.match / max) * 100}%` }} /> : null}
                  {d.quiet ? <span className="rounded-r-[4px] bg-chart-quiet" style={{ width: `${(d.quiet / max) * 100}%` }} /> : null}
                </span>
              </td>
              <td className="px-2 text-right tabular-nums">{d.match}</td>
              <td className="pl-2 text-right tabular-nums">{d.quiet}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
