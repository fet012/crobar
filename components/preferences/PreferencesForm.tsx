"use client";

import { useState } from "react";
import { TeamPicker } from "@/components/jersey/TeamPicker";
import type { PickerTeam } from "@/components/jersey/types";
import type { Preferences } from "@/lib/preferences";
import { btnPrimary } from "@/lib/ui";

type Status = "idle" | "busy" | "saved" | "unsubscribed" | "error";

const MESSAGES: Partial<Record<Status, string>> = {
  saved: "Saved. You’ll only hear from us about what you picked.",
  unsubscribed: "You’re unsubscribed. You’ll still get emails about a prize you’ve won.",
  error: "Something went wrong on our side. Please try again.",
};

export function PreferencesForm({ token, initial, teams }: { token: string; initial: Preferences; teams: PickerTeam[] }) {
  const [teamSlug, setTeamSlug] = useState(initial.teamSlug);
  const [matchday, setMatchday] = useState(initial.matchday);
  const [nights, setNights] = useState(initial.nights);
  const [status, setStatus] = useState<Status>("idle");
  const team = teams.find((t) => t.slug === teamSlug);
  const busy = status === "busy";

  /** Every change hides the last message, so "Saved" never sits beside unsaved changes. */
  const edit = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setStatus("idle");
  };

  const post = async (url: string, body: object | null, done: Status) => {
    setStatus("busy");
    try {
      const res = await fetch(url, {
        method: "POST",
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      setStatus(res.ok ? done : "error");
      return res.ok;
    } catch {
      setStatus("error");
      return false;
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    // A team that is no longer offered isn't in the list: leave it unchanged.
    void post("/api/preferences", { t: token, matchday, nights, ...(team ? { teamSlug } : {}) }, "saved");
  };
  const unsubscribe = async () => {
    if (await post(`/api/unsubscribe?t=${encodeURIComponent(token)}`, null, "unsubscribed")) {
      setMatchday(false);
      setNights(false);
    }
  };

  return (
    <form onSubmit={save}>
      <p className="mt-3 text-body-l text-cream/90">For {initial.email}</p>

      <h2 id="pref-team-title" className="mt-10 font-display text-h2 font-extrabold text-cream">
        Your team
      </h2>
      <div className="mt-4">
        <label htmlFor="pref-team" className="sr-only">
          Your team
        </label>
        <TeamPicker teams={teams} value={teamSlug} onChange={edit(setTeamSlug)} buttonId="pref-team" />
      </div>

      <h2 className="mt-10 font-display text-h2 font-extrabold text-cream">What we send you</h2>
      <div className="mt-3 divide-y divide-line border-y border-line">
        <Toggle checked={matchday} onChange={edit(setMatchday)}>
          Match-day emails{team ? ` for ${team.shortName}` : ""}
        </Toggle>
        <Toggle checked={nights} onChange={edit(setNights)}>
          Nights and offers
        </Toggle>
      </div>

      <div role="status" className="mt-6">
        {MESSAGES[status] ? (
          <p className={`border-l-4 bg-turf px-4 py-3 text-body text-cream ${status === "error" ? "border-flag" : "border-gold"}`}>
            {MESSAGES[status]}
          </p>
        ) : null}
      </div>

      <button type="submit" disabled={busy} aria-busy={busy || undefined} className={`${btnPrimary} mt-6`}>
        Save
      </button>
      <button
        type="button"
        onClick={unsubscribe}
        disabled={busy}
        className="press mt-3 inline-flex h-14 w-full items-center justify-center rounded-full border border-line px-6 text-button font-medium text-cream hover:border-gold disabled:opacity-60"
      >
        Unsubscribe from everything
      </button>
    </form>
  );
}

function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-[60px] cursor-pointer items-center justify-between gap-4 py-3">
      <span className="text-[17px] font-medium text-cream">{children}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative h-8 w-14 shrink-0 rounded-full border border-sage bg-turf transition-colors after:absolute after:left-1 after:top-1 after:h-[22px] after:w-[22px] after:rounded-full after:bg-sage after:transition-transform peer-checked:border-gold peer-checked:bg-gold peer-checked:after:translate-x-6 peer-checked:after:bg-pitch peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-gold"
      />
    </label>
  );
}
