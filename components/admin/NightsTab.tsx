"use client";

import { useState } from "react";
import type { NightRow, NightsResponse } from "@/lib/admin/nights";
import { aDanger, aH1, aH2, aInput, aPrimary, aSecondary } from "@/lib/adminUi";
import { dayLabel, formatKickoff, lagosDate, lagosTime } from "@/lib/lagos";
import { adminFetch, useAdminData } from "./api";
import { Notice, people } from "./bits";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** Monday first, as staff think of a week. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

/** When it happens, in words. */
function when(n: NightRow): string {
  const time = formatKickoff(lagosTime("2027-01-01", n.startTime));
  if (n.date) return `${dayLabel(n.date, lagosDate(new Date()))}, ${time}`;
  return `Every ${WEEKDAYS[n.weekday ?? 0]}, ${time}${n.quietDayOnly ? ", unless there’s a match on the big screen" : ""}`;
}

function status(n: NightRow): string {
  if (n.over) return "This one is over.";
  if (!n.active) return "Hidden from guests.";
  if (n.date) return "";
  return n.next ? `Next: ${dayLabel(n.next, lagosDate(new Date()))}.` : "Not on in the next two weeks: there’s a match each time.";
}

/** Crop a photo to an 800 px square JPEG in the browser. This also drops its location data. */
async function squarePhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(800, side);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // behind see-through PNGs
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function NightsTab() {
  const { data, error, reload } = useAdminData<NightsResponse>("nights");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState<"new" | NightRow | null>(null);

  const act = async (key: string, run: () => Promise<string>) => {
    setBusy(key);
    setNote(null);
    try {
      setNote({ text: await run() });
      return true;
    } catch (e) {
      setNote({ text: (e as Error).message, bad: true });
      return false;
    } finally {
      await reload();
      setBusy("");
    }
  };
  const openForm = (f: "new" | NightRow) => {
    setForm(f);
    window.scrollTo({ top: 0 });
  };
  const editing = form && form !== "new" ? form : null;
  const save = async (body: Record<string, unknown>) => {
    const ok = await act("save", async () => {
      await adminFetch("nights", { method: editing ? "PUT" : "POST", body: { ...body, ...(editing ? { id: editing.id } : {}) } });
      return `${body.title} is saved.`;
    });
    if (ok) setForm(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="max-w-[860px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={aH1}>Events</h1>
        <button type="button" className={aPrimary} onClick={() => openForm("new")}>
          Add an event
        </button>
      </div>
      <p className="mt-3 max-w-[620px] text-body text-line">
        Quizzes, snooker, food offers: anything for the days without a big match. Guests see the next two weeks on the What’s on page. All times are Lagos time.
      </p>
      {data ? (
        <p className="mt-1 max-w-[620px] text-small text-line">
          Members who turn on “Events and offers” get an email on Mondays at 10am with that week’s events ({data.subscribers ? people(data.subscribers, "member") : "none"} so far). A week without events has no email.
        </p>
      ) : null}
      <div role="status" className="mt-4 space-y-3">
        {note ? <Notice bad={note.bad}>{note.text}</Notice> : null}
        {error ? <Notice bad>{error}</Notice> : null}
        {data?.emailsBlocked ? <Notice>The Monday email is off. {data.emailsBlocked}</Notice> : null}
        {data?.lastEmailFailed ? <Notice bad>The last Monday email run didn’t work.</Notice> : null}
      </div>

      {form ? <NightForm key={editing?.id ?? "new"} night={editing} busy={busy === "save"} onSave={save} onClose={() => setForm(null)} onProblem={(text) => setNote({ text, bad: true })} /> : null}

      {data && !data.rows.length ? <p className="mt-8 text-body text-line">No events yet.</p> : null}
      {data?.rows.length ? (
        <ul className="mt-8 divide-y divide-line/20 border-y border-line/20">
          {data.rows.map((n) => (
            <Row
              key={n.id}
              n={n}
              busy={!!busy}
              onEdit={() => openForm(n)}
              onActive={(active) =>
                act(n.id, async () => {
                  await adminFetch("nights", { method: "PATCH", body: { id: n.id, active } });
                  return active ? `Guests can see ${n.title}.` : `${n.title} is hidden from guests.`;
                })
              }
              onDelete={() =>
                act(n.id, async () => {
                  await adminFetch(`nights?id=${n.id}`, { method: "DELETE" });
                  if (editing?.id === n.id) setForm(null);
                  return `${n.title} is deleted.`;
                })
              }
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Row({ n, busy, onEdit, onActive, onDelete }: { n: NightRow; busy: boolean; onEdit: () => void; onActive: (v: boolean) => void; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <Photo src={n.image} />
      <div className="min-w-0 flex-1 basis-[200px]">
        <p className={`text-body font-medium [overflow-wrap:anywhere] ${n.over || !n.active ? "text-line" : ""}`}>{n.title}</p>
        <p className="text-small text-line">
          {when(n)}. {status(n)}
        </p>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body">Delete it for good?</span>
          <button type="button" autoFocus disabled={busy} className={aSecondary} onClick={() => setConfirming(false)}>
            Keep it
          </button>
          <button type="button" disabled={busy} className={aDanger} onClick={onDelete}>
            Delete
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {n.over ? null : (
            <label className="mr-1 flex min-h-11 cursor-pointer items-center gap-2 text-body">
              <input type="checkbox" checked={n.active} disabled={busy} onChange={(e) => onActive(e.target.checked)} aria-label={`Showing ${n.title} to guests`} className="h-5 w-5 accent-pitch" />
              Showing
            </label>
          )}
          <button type="button" disabled={busy} className={aSecondary} onClick={onEdit} aria-label={`Change ${n.title}`}>
            Change
          </button>
          <button type="button" disabled={busy} className={aDanger} onClick={() => setConfirming(true)} aria-label={`Delete ${n.title}`}>
            Delete
          </button>
        </div>
      )}
    </li>
  );
}

const Photo = ({ src }: { src: string | null }) =>
  src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a small preview, sometimes a data: address
    <img src={src} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-panel object-cover" />
  ) : null;

function NightForm({ night, busy, onSave, onClose, onProblem }: {
  night: NightRow | null;
  busy: boolean;
  onSave: (body: Record<string, unknown>) => void;
  onClose: () => void;
  onProblem: (text: string) => void;
}) {
  const [weekly, setWeekly] = useState(night ? night.weekday !== null : true);
  /** undefined = leave the photo as it is, null = remove it. */
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const shown = photo === undefined ? (night?.image ?? null) : photo;

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      setPhoto(await squarePhoto(file));
    } catch {
      onProblem("That photo couldn’t be opened. Try a JPG or PNG.");
    }
    input.value = "";
  };
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    onSave({
      title: String(v.get("title")).trim(),
      description: v.get("description"),
      startTime: v.get("startTime"),
      ...(weekly ? { weekday: Number(v.get("weekday")), quietDayOnly: v.get("quietDayOnly") === "on" } : { date: v.get("date") }),
      ...(photo === undefined ? {} : { photo }),
    });
  };

  return (
    <form onSubmit={submit} className="mt-5 rounded-panel border border-line/40 p-4 sm:p-5">
      <h2 className={aH2}>{night ? "Change this event" : "Add an event"}</h2>
      <label className="mt-3 block text-small text-line">
        Name
        <input name="title" maxLength={60} required autoFocus autoComplete="off" defaultValue={night?.title} className={`${aInput} mt-1`} />
      </label>
      <label className="mt-4 block text-small text-line">
        Description, one line (optional)
        <input name="description" maxLength={200} autoComplete="off" defaultValue={night?.description} className={`${aInput} mt-1`} />
      </label>
      <fieldset className="mt-4">
        <legend className="text-small text-line">When</legend>
        <div className="flex flex-wrap gap-x-6">
          {[true, false].map((w) => (
            <label key={String(w)} className="flex min-h-11 cursor-pointer items-center gap-2 text-body">
              <input type="radio" name="repeat" checked={weekly === w} onChange={() => setWeekly(w)} className="h-5 w-5 accent-pitch" />
              {w ? "Every week" : "Once"}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        {weekly ? (
          <label className="text-small text-line">
            Day
            <select name="weekday" defaultValue={night?.weekday ?? 3} className={`${aInput} mt-1`}>
              {WEEK.map((d) => (
                <option key={d} value={d}>
                  {WEEKDAYS[d]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="text-small text-line">
            Date
            <input name="date" type="date" required min={lagosDate(new Date())} defaultValue={night?.date ?? undefined} className={`${aInput} mt-1`} />
          </label>
        )}
        <label className="text-small text-line">
          Starts, Lagos time
          <input name="startTime" type="time" required defaultValue={night?.startTime} className={`${aInput} mt-1`} />
        </label>
      </div>
      {weekly ? (
        <label className="mt-4 flex min-h-11 w-fit cursor-pointer items-center gap-3 text-body">
          <input name="quietDayOnly" type="checkbox" defaultChecked={night?.quietDayOnly ?? true} className="h-5 w-5 shrink-0 accent-pitch" />
          Skip it on days with a match on the big screen
        </label>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Photo src={shown} />
        <label className={`${aSecondary} relative cursor-pointer focus-within:border-pitch focus-within:ring-2 focus-within:ring-pitch`}>
          {shown ? "Change the photo" : "Add a photo (optional)"}
          <input type="file" accept="image/*" onChange={pick} className="sr-only" />
        </label>
        {shown ? (
          <button type="button" className={aSecondary} onClick={() => setPhoto(null)}>
            Remove the photo
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-small text-line">Photos are cropped to a square.</p>
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={busy} className={aPrimary}>
          {busy ? "Saving…" : "Save event"}
        </button>
        <button type="button" className={aSecondary} onClick={onClose}>
          Close
        </button>
      </div>
    </form>
  );
}
