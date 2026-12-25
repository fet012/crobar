"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { TeamBadge } from "./TeamBadge";
import { LEAGUE_NAMES, type PickerTeam } from "./types";

/**
 * Team dropdown with a colour badge in front of each name, grouped by league.
 * A custom listbox (a native <select> can't show badges), following the ARIA "select-only combobox"
 * pattern: button + listbox, arrow keys, Home/End, Enter/Space, Esc, type-ahead.
 */
export function TeamPicker({
  teams,
  value,
  onChange,
  error,
  describedBy,
  buttonId,
}: {
  teams: PickerTeam[];
  value: string;
  onChange: (slug: string) => void;
  error?: string;
  describedBy?: string;
  buttonId: string;
}) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: "", at: 0 });

  const selected = teams.find((t) => t.slug === value);
  const groups = useMemo(
    () =>
      (Object.keys(LEAGUE_NAMES) as PickerTeam["league"][])
        .map((league) => ({ league, teams: teams.filter((t) => t.league === league) }))
        .filter((g) => g.teams.length > 0),
    [teams],
  );
  // Flat order matches the visual order, for keyboard movement.
  const flat = useMemo(() => groups.flatMap((g) => g.teams), [groups]);
  const optionId = (slug: string) => `${listId}-${slug}`;

  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(optionId(flat[active]?.slug ?? ""));
    el?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, open]);

  const openList = () => {
    const i = flat.findIndex((t) => t.slug === value);
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  };
  const choose = (i: number) => {
    const t = flat[i];
    if (!t) return;
    onChange(t.slug);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      openList();
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const last = flat.length - 1;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => Math.min(last, a + 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(last);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(active);
        break;
      case "Escape":
        e.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.text = now - ta.at > 700 ? e.key.toLowerCase() : ta.text + e.key.toLowerCase();
          ta.at = now;
          const i = flat.findIndex((t) => t.name.toLowerCase().startsWith(ta.text) || t.shortName.toLowerCase().startsWith(ta.text));
          if (i >= 0) setActive(i);
        }
    }
  };

  const border = error ? "border-2 border-flag" : open ? "border border-gold" : "border border-line hover:border-sage";

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        id={buttonId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onButtonKey}
        className={`flex h-14 w-full items-center gap-3 rounded-panel bg-turf px-4 text-left text-body ${border}`}
      >
        {selected ? (
          <>
            <TeamBadge team={selected} size={30} />
            <span className="flex-1 truncate text-cream">{selected.name}</span>
          </>
        ) : (
          <span className="flex-1 text-sage">Choose your team</span>
        )}
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`shrink-0 text-sage transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>

      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={buttonId}
          aria-activedescendant={flat[active] ? optionId(flat[active].slug) : undefined}
          onKeyDown={onListKey}
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(360px,55dvh)] overflow-y-auto overscroll-contain rounded-panel border border-line bg-turf py-1 shadow-[0_12px_32px_rgba(0,0,0,.45)] outline-none"
        >
          {groups.map((g) => (
            <div key={g.league} role="group" aria-labelledby={`${listId}-${g.league}`}>
              <div id={`${listId}-${g.league}`} className="px-4 pb-1 pt-3 text-small font-medium text-sage">
                {LEAGUE_NAMES[g.league]}
              </div>
              {g.teams.map((t) => {
                const i = flat.indexOf(t);
                const isSel = t.slug === value;
                return (
                  <div
                    key={t.slug}
                    id={optionId(t.slug)}
                    role="option"
                    aria-selected={isSel}
                    onPointerEnter={() => setActive(i)}
                    onClick={() => choose(i)}
                    className={`flex min-h-[52px] cursor-pointer items-center gap-3 px-4 ${i === active ? "bg-turf-2" : ""}`}
                  >
                    <TeamBadge team={t} size={30} />
                    <span className={`flex-1 text-body ${isSel ? "font-medium text-gold" : "text-cream"}`}>{t.name}</span>
                    {isSel && (
                      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#D9A441" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m4.5 10.5 3.5 3.5 7.5-8" />
                      </svg>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
