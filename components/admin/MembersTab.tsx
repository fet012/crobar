"use client";

import { useEffect, useRef, useState } from "react";
import { TeamBadge } from "@/components/jersey/TeamBadge";
import type { PickerTeam } from "@/components/jersey/types";
import type { MemberRow, MembersResponse, TeamCount } from "@/lib/admin/members";
import { aDanger, aH1, aH2, aInput, aPrimary, aSecondary, aTd, aTh } from "@/lib/adminUi";
import { adminFetch, useAdminData } from "./api";
import { dateOnly, dateTime, Notice, Pager, people } from "./bits";
import { VisitHistory } from "./VisitHistory";

const NONE = { team: "", source: "", emails: "", shirt: "" };

export function MembersTab({ teams }: { teams: PickerTeam[] }) {
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState(NONE);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MemberRow | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [typed]);

  const search = new URLSearchParams({ q, ...filters }).toString();
  const { data, error, loading, reload } = useAdminData<MembersResponse>(`members?${search}&page=${page}`);
  const filtered = !!q || Object.values(filters).some(Boolean);
  const set = (k: keyof typeof NONE, v: string) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };
  const badge = (slug: string, size = 26) => {
    const t = teams.find((x) => x.slug === slug);
    return t ? <TeamBadge team={t} size={size} /> : null;
  };
  const select = (k: keyof typeof NONE, label: string, options: [string, string][]) => (
    <select aria-label={label} value={filters[k]} onChange={(e) => set(k, e.target.value)} className={`${aInput} sm:w-auto`}>
      {options.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={aH1}>Members</h1>
        {data?.total ? (
          <a href={`/api/admin/export?kind=members&${search}`} className={aSecondary}>
            Download {people(data.total, "member")} (Excel)
          </a>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <input
          type="search"
          aria-label="Search members"
          placeholder="Name, code, email or phone"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={`${aInput} sm:w-[260px]`}
        />
        {select("source", "Where they joined", [["", "Joined anywhere"], ["qr", "Joined at Crobar"], ["home", "Joined from home"]])}
        {select("emails", "Emails", [["", "Emails on or off"], ["on", "Emails on"], ["off", "Emails off"]])}
        {select("shirt", "Shirt name", [["", "Any shirt status"], ["pending", "Shirt to approve"], ["approved", "Shirt approved"], ["rejected", "Shirt rejected"]])}
      </div>

      {error ? (
        <div className="mt-5" role="alert">
          <Notice bad>{error}</Notice>
        </div>
      ) : null}
      {data ? (
        <div className={`mt-8 gap-10 transition-opacity xl:flex ${loading ? "opacity-60" : ""}`}>
          <TeamBars counts={data.teams} active={filters.team} onPick={(slug) => set("team", slug)} badge={badge} />
          <section aria-label="Member list" className="mt-8 min-w-0 flex-1 xl:mt-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className={aH2}>{people(data.total, "member")}</h2>
              {filtered ? (
                <button
                  type="button"
                  className="h-11 px-1 text-body font-medium underline underline-offset-4"
                  onClick={() => {
                    setTyped("");
                    setQ("");
                    setFilters(NONE);
                    setPage(1);
                  }}
                >
                  Clear filters
                </button>
              ) : null}
            </div>
            {data.rows.length ? (
              <table className="mt-3 w-full border-collapse">
                <thead className="border-b border-line/40">
                  <tr>
                    <th className={aTh}>Name</th>
                    <th className={aTh}>Phone</th>
                    <th className={`${aTh} hidden 2xl:table-cell`}>Email</th>
                    <th className={`${aTh} hidden text-right sm:table-cell`}>Visits</th>
                    <th className={`${aTh} hidden md:table-cell`}>Last visit</th>
                    <th className={`${aTh} hidden md:table-cell xl:hidden 2xl:table-cell`}>Joined</th>
                    <th className={`${aTh} hidden sm:table-cell`}>Emails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/20">
                  {data.rows.map((m) => (
                    <tr key={m.id} className="hover:bg-cream/40">
                      <td className={aTd}>
                        <button type="button" onClick={() => setSelected(m)} className="flex min-h-[32px] items-center gap-2.5 text-left font-medium underline decoration-line/40 underline-offset-4 hover:decoration-pitch">
                          {badge(m.team)}
                          <span className="block min-w-[110px] [overflow-wrap:anywhere]">
                            {m.name}
                            {m.code ? <span className="block text-small font-normal text-line">{m.code}</span> : null}
                          </span>
                        </button>
                      </td>
                      <td className={`${aTd} whitespace-nowrap font-semibold tabular-nums`}>{m.phone}</td>
                      <td className={`${aTd} hidden font-semibold 2xl:table-cell`}>
                        <span className="block min-w-[200px] [overflow-wrap:anywhere]">{m.email}</span>
                      </td>
                      <td className={`${aTd} hidden text-right tabular-nums sm:table-cell`}>{m.visits}</td>
                      <td className={`${aTd} hidden whitespace-nowrap md:table-cell`}>{dateOnly(m.lastVisit)}</td>
                      <td className={`${aTd} hidden whitespace-nowrap md:table-cell xl:hidden 2xl:table-cell`}>{dateOnly(m.joined)}</td>
                      <td className={`${aTd} hidden sm:table-cell`}>{m.matchday || m.nights ? "On" : "Off"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-3 text-body text-line">{filtered ? "Nobody matches those filters." : "No members yet. They appear here as soon as they join."}</p>
            )}
            <Pager page={page} pages={data.pages} onPage={setPage} />
          </section>
        </div>
      ) : !error ? (
        <p className="mt-8 text-body text-line">Loading members…</p>
      ) : null}

      {selected ? (
        <MemberDialog
          member={selected}
          teamName={teams.find((t) => t.slug === selected.team)?.name ?? "No team"}
          onClose={() => setSelected(null)}
          onChanged={reload}
        />
      ) : null}
    </>
  );
}

/** Members by team: one colour, longest first, every value printed. Each row also filters the list. */
function TeamBars({ counts, active, onPick, badge }: { counts: TeamCount[]; active: string; onPick: (slug: string) => void; badge: (slug: string, size?: number) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  const max = Math.max(1, ...counts.map((c) => c.count));
  const shown = all ? counts : counts.filter((c, i) => i < 10 || c.slug === active);
  return (
    <section aria-labelledby="by-team" className="xl:w-[320px] xl:shrink-0">
      <h2 id="by-team" className={aH2}>
        Members by team
      </h2>
      <ul className="mt-3 max-w-[520px]">
        {shown.map((c, i) => (
          // Top 5 on small screens, so the member list isn't pushed far down.
          <li key={c.slug} className={!all && i >= 5 && c.slug !== active ? "hidden xl:block" : ""}>
            <button
              type="button"
              aria-pressed={active === c.slug}
              onClick={() => onPick(active === c.slug ? "" : c.slug)}
              className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-panel px-2 text-left text-small text-pitch hover:bg-cream/60 ${active === c.slug ? "bg-cream font-semibold" : ""}`}
            >
              {badge(c.slug, 24)}
              <span className="w-[84px] shrink-0 truncate">{c.name}</span>
              <span className="flex min-w-0 flex-1 items-center gap-2">
                {c.count ? <span aria-hidden="true" className="h-3.5 shrink rounded-r-[4px] bg-chart-quiet" style={{ width: `${(c.count / max) * 100}%` }} /> : null}
                <span className="shrink-0 tabular-nums">{c.count.toLocaleString("en")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {counts.length > 10 ? (
        <button type="button" onClick={() => setAll(!all)} className="h-11 px-2 text-small font-medium text-pitch underline underline-offset-4">
          {all ? "Show fewer teams" : `Show all ${counts.length} teams`}
        </button>
      ) : null}
    </section>
  );
}

function MemberDialog({ member: m, teamName, onClose, onChanged }: { member: MemberRow; teamName: string; onClose: () => void; onChanged: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /** Goes up when a visit is logged here, to load the history again. */
  const [logged, setLogged] = useState(0);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  const act = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setNote(null);
    try {
      const text = await work();
      onChanged();
      if (text === null) return ref.current?.close();
      setNote({ text });
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
    }
    setBusy(false);
  };
  const logVisit = () =>
    act(async () => {
      const { logged: isNew } = await adminFetch<{ logged: boolean }>("visits", { method: "POST", body: { memberId: m.id } });
      setLogged((n) => n + 1);
      return isNew ? "Today’s visit is logged." : "Today’s visit was already logged.";
    });
  const resend = () =>
    act(async () => {
      await adminFetch("members/welcome", { method: "POST", body: { id: m.id } });
      return "Welcome email sent.";
    });
  const remove = () =>
    act(async () => {
      await adminFetch(`members?id=${m.id}`, { method: "DELETE" });
      return null;
    });

  const emails = m.unsubscribed ? "Unsubscribed" : [m.matchday && "Match days", m.nights && "Events and offers"].filter(Boolean).join(", ") || "Off";
  const facts: [string, string][] = [
    ["Crobar code", m.code || "None yet"],
    ["Phone", m.phone],
    ["Email", m.email],
    ["Team", teamName],
    ["Shirt", m.shirt ? `${m.shirt.name} ${m.shirt.number} (${{ pending: "to approve", approved: "approved", rejected: "rejected" }[m.shirt.status] ?? m.shirt.status})` : "None: joined for match-day alerts"],
    ["Joined", `${dateTime(m.joined)}, ${m.source === "qr" ? "at Crobar" : "from home"}`],
    ["Emails", emails],
    ["Welcome email", { sent: "Sent", failed: "Failed", pending: "Not sent" }[m.welcomeEmail] ?? m.welcomeEmail],
  ];
  return (
    <dialog
      ref={ref}
      aria-labelledby="member-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="m-auto w-[calc(100%-32px)] max-w-[480px] rounded-panel bg-white p-0 text-pitch backdrop:bg-pitch-deep/70"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="member-title" className={`${aH1} [overflow-wrap:anywhere]`}>
            {m.name}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} className="-mr-2 -mt-2 h-11 shrink-0 px-2 text-body font-medium underline underline-offset-4">
            Close
          </button>
        </div>
        <dl className="mt-4 divide-y divide-line/20 border-y border-line/20">
          {facts.map(([k, v]) => (
            <div key={k} className="flex gap-4 py-2 text-body">
              <dt className="w-[116px] shrink-0 text-line">{k}</dt>
              <dd className={`min-w-0 [overflow-wrap:anywhere] ${k === "Phone" || k === "Email" ? "font-semibold" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5">
          <VisitHistory key={logged} memberId={m.id} />
        </div>
        <div role="status" className="mt-4">
          {note ? <Notice bad={note.bad}>{note.text}</Notice> : null}
        </div>
        {confirming ? (
          <div className="mt-4">
            <p className="text-body">
              Delete {m.name}? This removes their name, contact details, shirt and visits. It can’t be undone. They’ll get an email to say it’s done.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" autoFocus disabled={busy} onClick={() => setConfirming(false)} className={aSecondary}>
                Keep them
              </button>
              <button type="button" disabled={busy} onClick={remove} className={aDanger}>
                Delete for good
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={logVisit} className={aPrimary}>
              Log today’s visit
            </button>
            <button type="button" disabled={busy} onClick={resend} className={aSecondary}>
              Send welcome email again
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(true)} className={aDanger}>
              Delete
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
