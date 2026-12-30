"use client";

import { useEffect, useState } from "react";
import { Versus } from "@/components/links/ScoreboardStrip";
import { postDevice, saveDeviceToken, useDeviceToken } from "@/lib/device";
import { dayLabel, formatKickoff } from "@/lib/lagos";
import type { MainMatches } from "@/lib/mainMatches";
import type { WhatsOnMatch } from "@/lib/whatsOn";
import { MatchPoster } from "./MatchPoster";

type MyTeam = { slug: string; shortName: string };

/** Each competition's current matchweek: posters for the big matches, the rest behind "See more". On a member's own phone, "My team" shows their team's next match only. */
export function MatchList({ matches, main }: { matches: WhatsOnMatch[]; main: MainMatches }) {
  const { today, rounds, others } = main;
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
  const hasPosters = rounds.length > 0;
  const listed = only ? matches.filter((m) => m.teams.includes(only.slug)).slice(0, 1) : others;
  for (const m of listed) days.set(m.date, [...(days.get(m.date) ?? []), m]);

  return (
    <>
      {/* On a member's phone the height is kept, so the list doesn't jump when the button appears. */}
      {token ? (
        <div className="mt-3 flex min-h-12 items-center">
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
      ) : null}
      <div aria-live="polite">{only && !days.size ? <p className="mt-6 text-body-l text-sage">No {only.shortName} matches in the next two weeks.</p> : null}</div>
      {!only && !hasPosters && !others.length ? <p className="mt-6 text-body-l text-sage">No matches coming up yet.</p> : null}
      {only ? null : rounds.map((r, i) => <Posters key={r.title} id={`round-${i}`} title={r.title} matches={r.matches} today={today} />)}
      {!only && hasPosters && others.length ? (
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore(!more)}
          className="press mt-6 inline-flex h-14 w-full items-center justify-center rounded-full border border-line px-6 text-button font-medium text-cream hover:border-gold"
        >
          {more ? "See less" : "See more matches"}
        </button>
      ) : null}
      {(only || more || !hasPosters ? Array.from(days) : []).map(([date, list]) => (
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

function Posters({ id, title, matches, today }: { id: string; title: string; matches: WhatsOnMatch[]; today: string }) {
  return (
    <section aria-labelledby={id} className="mt-6">
      <h2 id={id} className="font-display text-h2 font-extrabold text-cream">
        {title}
      </h2>
      <ul className="mt-4 space-y-3">
        {matches.map((m) => (
          <li key={m.id}>
            <MatchPoster m={m} today={today} />
          </li>
        ))}
      </ul>
    </section>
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
          {m.round ? `, ${m.round}` : null}
        </p>
        {m.showing ? <p className="rounded-full border border-gold px-3 py-0.5 font-medium text-cream">On the big screen</p> : null}
      </div>
    </li>
  );
}
