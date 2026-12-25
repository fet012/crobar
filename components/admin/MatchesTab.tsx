"use client";

import { useState } from "react";
import type { MatchesResponse, MatchRow } from "@/lib/admin/matches";
import { aDanger, aH1, aH2, aInput, aPrimary, aSecondary } from "@/lib/adminUi";
import { LAST_CALL_MS, matchdaySendAt } from "@/lib/fixtures/sendTime";
import { formatKickoff, formatLongDay, lagosDate } from "@/lib/lagos";
import { adminFetch, useAdminData } from "./api";
import { dateTime, Notice, people } from "./bits";

const COMPETITIONS = ["FA Cup", "Carabao Cup", "Europa League", "Copa del Rey", "AFCON", "World Cup Qualifier", "Friendly"];
const CALLED_OFF: Partial<Record<MatchRow["status"], string>> = {
  postponed: "Postponed",
  suspended: "Suspended",
  cancelled: "Cancelled",
  finished: "Finished",
};

/** What will happen, or has happened, with this match's emails. */
function emailStatus(m: MatchRow, blocked: boolean): string {
  const failed = m.emailFailed ? ` ${m.emailFailed} couldn’t be sent.` : "";
  if (m.emailed) return `Emailed ${people(m.emailed, "fan")}.${failed}`;
  if (failed) return failed.trim();
  if (CALLED_OFF[m.status]) return "";
  const fans = people(m.toEmail, "fan");
  if (!m.showing) return m.toEmail ? `Tick “On the big screen” to email ${fans}.` : "";
  if (!m.toEmail) return "No fans to email yet.";
  if (m.timeTbc) return `${fans} to email once the time is known.`;
  if (blocked) return `${fans} to email once emails are switched on.`;
  const kickoff = new Date(m.kickoffAt);
  const sendAt = matchdaySendAt(kickoff);
  if (Date.now() > kickoff.getTime() - LAST_CALL_MS) return "Too late to email fans.";
  if (Date.now() >= sendAt.getTime()) return `${fans} will be emailed within 15 minutes, or from 8am if it’s late.`;
  return `${fans} will be emailed at ${formatKickoff(sendAt)}${lagosDate(sendAt) === m.date ? " that day" : " the day before"}.`;
}

function dayTitle(date: string) {
  const day = (ahead: number) => lagosDate(new Date(Date.now() + ahead * 864e5));
  const long = formatLongDay(new Date(`${date}T12:00:00Z`));
  return date === day(0) ? `Today, ${long}` : date === day(1) ? `Tomorrow, ${long}` : long;
}

export function MatchesTab({ teamNames }: { teamNames: string[] }) {
  const { data, error, reload } = useAdminData<MatchesResponse>("matches");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  /** "new", or the hand-added match being changed. */
  const [form, setForm] = useState<"new" | MatchRow | null>(null);

  const act = async (key: string, run: () => Promise<string | null>) => {
    setBusy(key);
    setNote(null);
    try {
      const text = await run();
      if (text) setNote({ text });
      return true;
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
      return false;
    } finally {
      await reload();
      setBusy("");
    }
  };
  const update = () =>
    act("sync", async () => {
      const r = await adminFetch<{ created: number; updated: number }>("matches/sync", { method: "POST" });
      return r.created || r.updated ? `Up to date: ${people(r.created, "new match", "new matches")}, ${r.updated} changed.` : "Up to date. Nothing has changed.";
    });
  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    const id = form && form !== "new" ? form.id : undefined;
    const body = { ...v, showing: v.showing === "on", ...(id ? { id } : {}) };
    const ok = await act("save", async () => (await adminFetch<{ note: string }>("matches", { method: id ? "PUT" : "POST", body })).note);
    if (ok) setForm(null);
    window.scrollTo({ top: 0 });
  };

  const days = new Map<string, MatchRow[]>();
  for (const r of data?.rows ?? []) days.set(r.date, [...(days.get(r.date) ?? []), r]);
  const editing = form && form !== "new" ? form : null;

  return (
    <div className="max-w-[860px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={aH1}>Matches</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={aSecondary} disabled={!!busy} onClick={update}>
            {busy === "sync" ? "Updating…" : "Update now"}
          </button>
          <button type="button" className={aPrimary} onClick={() => setForm("new")}>
            Add a match
          </button>
        </div>
      </div>
      <p className="mt-3 max-w-[620px] text-body text-line">
        Premier League, La Liga and Championship matches with a team on our list are added automatically, and so is every Champions League match. Add cup and Super Eagles matches yourself. Fans are emailed only about matches you tick “On the big screen”, and never more than once a day. All times are Lagos time.
      </p>
      <p className="mt-1 text-small text-line">
        {data ? (data.lastSync ? `Last updated: ${dateTime(data.lastSync.at)}.` : "Not updated yet. Press “Update now”.") : null}
      </p>
      <div role="status" className="mt-4 space-y-3">
        {note ? <Notice bad={note.bad}>{note.text}</Notice> : null}
        {error ? <Notice bad>{error}</Notice> : null}
        {data?.emailsBlocked ? <Notice>Match-day emails are off. {data.emailsBlocked}</Notice> : null}
        {!note && data?.lastSync && !data.lastSync.ok ? <Notice bad>The last automatic update didn’t work, so times below may be out of date.</Notice> : null}
      </div>

      {form ? (
        <form key={editing?.id ?? "new"} onSubmit={save} className="mt-5 rounded-panel border border-line/40 p-4 sm:p-5">
          <h2 className={aH2}>{editing ? "Change this match" : "Add a match"}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <label className="text-small text-line">
              Home team
              <input name="home" list="team-names" maxLength={80} required autoFocus autoComplete="off" defaultValue={editing?.home.shortName} className={`${aInput} mt-1`} />
            </label>
            <label className="text-small text-line">
              Away team
              <input name="away" list="team-names" maxLength={80} required autoComplete="off" defaultValue={editing?.away.shortName} className={`${aInput} mt-1`} />
            </label>
            <label className="text-small text-line sm:col-span-2">
              Competition
              <input name="competition" list="competitions" maxLength={80} required autoComplete="off" defaultValue={editing?.competition} className={`${aInput} mt-1`} />
            </label>
            <label className="text-small text-line">
              Date
              <input name="date" type="date" required min={lagosDate(new Date())} defaultValue={editing?.date} className={`${aInput} mt-1`} />
            </label>
            <label className="text-small text-line">
              Kick-off, Lagos time
              <input name="time" type="time" required defaultValue={editing ? dateTime(editing.kickoffAt).slice(-5) : undefined} className={`${aInput} mt-1`} />
            </label>
          </div>
          <label className="mt-4 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-body">
            <input name="showing" type="checkbox" defaultChecked={editing?.showing ?? true} className="h-5 w-5 accent-pitch" />
            On the big screen
          </label>
          <p className="text-small text-line">Pick a team from the list if it’s there, so its fans can be emailed. Type any other team’s name.</p>
          <datalist id="team-names">{teamNames.map((n) => <option key={n} value={n} />)}</datalist>
          <datalist id="competitions">{COMPETITIONS.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={!!busy} className={aPrimary}>
              {busy === "save" ? "Saving…" : "Save match"}
            </button>
            <button type="button" className={aSecondary} onClick={() => setForm(null)}>
              Close
            </button>
          </div>
        </form>
      ) : null}

      {data && !data.rows.length ? <p className="mt-8 text-body text-line">No matches yet.</p> : null}
      {Array.from(days).map(([date, rows]) => (
        <section key={date} aria-labelledby={`day-${date}`} className="mt-8">
          <h2 id={`day-${date}`} className={aH2}>
            {dayTitle(date)}
          </h2>
          <ul className="mt-2 divide-y divide-line/20 border-y border-line/20">
            {rows.map((m) => (
              <Match
                key={m.id}
                m={m}
                blocked={!!data?.emailsBlocked}
                busy={!!busy}
                onShowing={(showing) => act(m.id, async () => (await adminFetch("matches", { method: "PATCH", body: { id: m.id, showing } }), null))}
                onEdit={() => {
                  setForm(m);
                  window.scrollTo({ top: 0 });
                }}
                onCancel={(cancelled) =>
                  act(m.id, async () => {
                    await adminFetch("matches", { method: "PATCH", body: { id: m.id, cancelled } });
                    return `${m.home.shortName} v ${m.away.shortName} is ${cancelled ? "cancelled" : "back on"}.`;
                  })
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Match({ m, blocked, busy, onShowing, onEdit, onCancel }: {
  m: MatchRow;
  blocked: boolean;
  busy: boolean;
  onShowing: (v: boolean) => void;
  onEdit: () => void;
  onCancel: (v: boolean) => void;
}) {
  const title = `${m.home.shortName} v ${m.away.shortName}`;
  const off = CALLED_OFF[m.status];
  const bar = (color: string | null) => <span aria-hidden="true" className="h-5 w-1 shrink-0 ring-1 ring-line/30" style={{ backgroundColor: color ?? "#AEBFB2" }} />;
  return (
    <li className="grid grid-cols-[72px_1fr] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[84px_1fr_auto]">
      <p className={`font-display text-[22px] font-extrabold leading-none tabular-nums ${off ? "text-line line-through" : ""}`}>
        {m.timeTbc ? <span className="font-sans text-small font-normal leading-tight text-line">No time yet</span> : formatKickoff(new Date(m.kickoffAt))}
      </p>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-body font-medium">
          <span className="inline-flex items-center gap-2">
            {bar(m.home.color)}
            {m.home.shortName}
          </span>
          <span className="font-normal text-line">v</span>
          <span className="inline-flex items-center gap-2">
            {bar(m.away.color)}
            {m.away.shortName}
          </span>
          {off ? <span className="rounded-panel bg-flag/25 px-2 text-small">{off}</span> : null}
        </p>
        <p className="text-small text-line">
          {m.competition}
          {m.source === "manual" ? ", added by staff" : ""}. {emailStatus(m, blocked)}
        </p>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 sm:col-start-3 sm:justify-end">
        {m.source === "manual" && m.status !== "finished" ? (
          m.status === "cancelled" ? (
            <button type="button" className={aSecondary} disabled={busy} onClick={() => onCancel(false)} aria-label={`Put back ${title}`}>
              Put back
            </button>
          ) : (
            <>
              <button type="button" className={aSecondary} disabled={busy} onClick={onEdit} aria-label={`Change ${title}`}>
                Change
              </button>
              <button type="button" className={aDanger} disabled={busy} onClick={() => onCancel(true)} aria-label={`Cancel ${title}`}>
                Cancel match
              </button>
            </>
          )
        ) : null}
        {off ? null : (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-body">
            <input type="checkbox" checked={m.showing} disabled={busy} onChange={(e) => onShowing(e.target.checked)} aria-label={`${title} on the big screen`} className="h-5 w-5 accent-pitch" />
            On the big screen
          </label>
        )}
      </div>
    </li>
  );
}
