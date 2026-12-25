"use client";

import { useState } from "react";
import type { StaffRow } from "@/app/api/admin/staff/route";
import { aDanger, aH1, aH2, aInput, aPrimary, aSecondary } from "@/lib/adminUi";
import { adminFetch, useAdminData } from "./api";
import { dateTime, Notice } from "./bits";

export function StaffTab() {
  const { data, error, reload } = useAdminData<{ staff: StaffRow[] }>("staff");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  /** Which person has their password form or remove question open. */
  const [open, setOpen] = useState<{ id: string; what: "password" | "remove" } | null>(null);

  const act = async (path: string, method: string, body: unknown, done: string) => {
    setBusy(true);
    setNote(null);
    try {
      await adminFetch(path, { method, body });
      setNote({ text: done });
      setOpen(null);
      await reload();
      return true;
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { name, email, password } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (await act("staff", "POST", { name, email, password }, `${name} can now sign in. Give them the password in person.`)) form.reset();
  };

  return (
    <div className="max-w-[640px]">
      <h1 className={aH1}>Staff</h1>
      <p className="mt-3 text-body text-line">Everyone on this list can see and change everything here, including this list.</p>
      <div role="status" className="mt-5">
        {note ? <Notice bad={note.bad}>{note.text}</Notice> : error ? <Notice bad>{error}</Notice> : null}
      </div>

      <ul className="mt-5 divide-y divide-line/20 border-y border-line/20">
        {data?.staff.map((s) => {
          const mode = open?.id === s.id ? open.what : null;
          return (
            <li key={s.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-body font-medium [overflow-wrap:anywhere]">
                    {s.name || s.email}
                    {s.you ? " (you)" : ""}
                  </p>
                  <p className="text-small text-line [overflow-wrap:anywhere]">{s.email}</p>
                  <p className="text-small text-line">Last signed in: {dateTime(s.lastLogin)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={aSecondary} onClick={() => setOpen(mode === "password" ? null : { id: s.id, what: "password" })}>
                    New password
                  </button>
                  {s.you ? null : (
                    <button type="button" className={aDanger} onClick={() => setOpen(mode === "remove" ? null : { id: s.id, what: "remove" })}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
              {mode === "password" ? (
                <form
                  className="mt-3 flex flex-wrap items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const password = new FormData(e.currentTarget).get("password");
                    void act("staff", "PATCH", { id: s.id, password }, `New password saved for ${s.name || s.email}.`);
                  }}
                >
                  <label className="min-w-[220px] flex-1 text-small text-line">
                    New password, at least 10 characters
                    <input name="password" type="password" autoComplete="new-password" minLength={10} required className={`${aInput} mt-1`} />
                  </label>
                  <button type="submit" disabled={busy} className={aPrimary}>
                    Save
                  </button>
                </form>
              ) : null}
              {mode === "remove" ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <p className="mr-2 text-body">Remove {s.name || s.email}? They’re signed out straight away.</p>
                  <button type="button" className={aSecondary} onClick={() => setOpen(null)}>
                    Keep them
                  </button>
                  <button type="button" disabled={busy} className={aDanger} onClick={() => act(`staff?id=${s.id}`, "DELETE", undefined, `${s.name || s.email} is removed.`)}>
                    Yes, remove
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <h2 className={`${aH2} mt-10`}>Add someone</h2>
      <form onSubmit={add} className="mt-3 grid gap-4 sm:grid-cols-2">
        <label className="text-small text-line">
          Name
          <input name="name" maxLength={80} autoComplete="off" required className={`${aInput} mt-1`} />
        </label>
        <label className="text-small text-line">
          Email
          <input name="email" type="email" autoComplete="off" required className={`${aInput} mt-1`} />
        </label>
        <label className="text-small text-line">
          Password, at least 10 characters
          <input name="password" type="password" autoComplete="new-password" minLength={10} required className={`${aInput} mt-1`} />
        </label>
        <div className="flex items-end">
          <button type="submit" disabled={busy} className={aPrimary}>
            Add to staff
          </button>
        </div>
      </form>
    </div>
  );
}
