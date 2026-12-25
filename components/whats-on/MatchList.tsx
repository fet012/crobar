"use client";

import { useEffect, useState } from "react";
import { Versus } from "@/components/links/ScoreboardStrip";
import { postDevice, saveDeviceToken, useDeviceToken } from "@/lib/device";
import { dayLabel, formatKickoff } from "@/lib/lagos";
import type { MainMatches } from "@/lib/mainMatches";
import type { WhatsOnMatch } from "@/lib/whatsOn";
import { MatchPoster } from "./MatchPoster";

type MyTeam = { slug: string; shortName: string };

/** The weekend's posters, then every other match by day behind "See more". On a member's own phone, "My team" narrows them to their team's. */
export function MatchList({ matches, main }: { matches: WhatsOnMatch[]; main: MainMatches }) {
  const { today } = main;
  const token = useDeviceToken();
  const [more, setMore] = useState(false);
  const [team, setTeam] = useState<MyTeam | null>(null);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    if (!token) return setTeam(null);
    let current = true;
    postDevice("/api/my-team", token)
      .then(async (res) => {
        if (res.status === 401) return saveDeviceToken(null);
        const body = res.ok ? ((await res.json()) as { team: MyTeam | null }) : null;
        if (current) setTeam(body?.team ?? null);
      })
      .catch(() => undefined); // the full list is still there
    return () => {
      current = false;
    };
  }, [token]);

  const only = mine ? team : null;
  const days = new Map<string, WhatsOnMatch[]>();
  const posters = new Set(main.matches.map((m) => m.id));
  const others = matches.filter((m) => !posters.has(m.id));
  for (const m of only ? matches : others) if (!only || m.teams.includes(only.slug)) days.set(m.date, [...(days.get(m.date) ?? []), m]);

  return (
    <>
      {/* The height is kept, so the list doesn't jump when the button appears. */}
      <div className="mt-3 flex min-h-12 items-center justify-between gap-4">
        <p className="text-body-l text-cream/90">All times are Lagos time.</p>
        {team ? (
          <button
            type="button"
            aria-pressed={mine}
            onClick={() => setMine(!mine)}
            className={`press h-12 shrink-0 rounded-full border px-5 text-body font-medium ${mine ? "border-gold bg-gold text-pitch" : "border-line text-cream hover:border-gold"}`}
          >
            My team<span className="sr-only">: {team.shortName}</span>
          </button>
        ) : null}
      </div>
      <div aria-live="polite">{only && !days.size ? <p className="mt-6 text-body-l text-sage">No {only.shortName} matches in the next two weeks.</p> : null}</div>
      {only || !main.matches.length ? null : (
        <section aria-labelledby="main-matches" className="mt-6">
          <h2 id="main-matches" className="font-display text-h2 font-extrabold text-cream">
            {main.weekend ? "Watch the weekend at Crobar" : "Next big games: watch them at Crobar"}
          </h2>
          <ul className="mt-4 space-y-3">
            {main.matches.map((m) => (
              <li key={m.id}>
                <MatchPoster m={m} today={today} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!only && main.matches.length && others.length ? (
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore(!more)}
          className="press mt-6 inline-flex h-14 w-full items-center justify-center rounded-full border border-line px-6 text-button font-medium text-cream hover:border-gold"
        >
          {more ? "See fewer matches" : `See ${others.length} more ${others.length === 1 ? "match" : "matches"}`}
        </button>
      ) : null}
      {(only || more || !main.matches.length ? Array.from(days) : []).map(([date, list]) => (
        <section key={date} aria-labelledby={`day-${date}`} className="mt-8">
          <h2 id={`day-${date}`} className="font-display text-h2 font-extrabold text-cream">
            {dayLabel(date, today)}
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {list.map((m) => (
              <Match key={m.id} m={m} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** A club that isn't on our list may have no code. Its full name is on the line below. */
const withCode = (t: WhatsOnMatch["home"]) => ({ ...t, code: t.code || t.shortName.slice(0, 3).toUpperCase() });

function Match({ m }: { m: WhatsOnMatch }) {
  return (
    <li className="py-4">
      <div className="flex items-center justify-between gap-4">
        <Versus home={withCode(m.home)} away={withCode(m.away)} />
        <p className="shrink-0 font-display text-score font-extrabold uppercase tabular-nums text-gold">{formatKickoff(new Date(m.kickoffAt))}</p>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-small">
        <p className="text-sage">
          {m.home.shortName} v {m.away.shortName}, {m.competition}
        </p>
        {m.showing ? <p className="rounded-full border border-gold px-3 py-0.5 font-medium text-cream">On the big screen</p> : null}
      </div>
    </li>
  );
}
