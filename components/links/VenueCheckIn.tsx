"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/Logo";
import type { CheckInResponse } from "@/lib/checkIn";
import { DEVICE_KEY, postDevice, readDeviceToken, saveDeviceToken } from "@/lib/device";
import { btnPrimary, linksColumn, textLink } from "@/lib/ui";
import { AnnouncementPopup } from "./AnnouncementPopup";
import { ScoreboardStrip } from "./ScoreboardStrip";

type State = "new" | "checking" | "failed" | CheckInResponse;

// Runs while the HTML is being read, before anything is painted: a phone with a saved token sees
// "Checking you in…" straight away, never the new-guest block first (brief §3.4).
// It takes itself down after 8 s in case the app's JavaScript never loads.
const PRE_PAINT = `(function(d){try{if(localStorage.getItem(${JSON.stringify(DEVICE_KEY)})){d.setAttribute("data-known","");setTimeout(function(){d.removeAttribute("data-known")},8000)}}catch(e){}})(document.currentScript.parentElement)`;

/**
 * The main block at the venue (`/?from=qr`). Known device → check in and say welcome back.
 * New or unknown device → `children` (the new-guest block).
 */
export function VenueCheckIn({ joinHref, children }: { joinHref: string; children: ReactNode }) {
  const [state, setState] = useState<State>("new");
  /** The first check is over: safe to show the popup without covering "Checking you in…". */
  const [settled, setSettled] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  const run = useCallback(async () => {
    const token = readDeviceToken();
    if (!token) return setState("new");
    setState("checking");
    try {
      const res = await postDevice("/api/checkin", token);
      if (res.status === 401) {
        saveDeviceToken(null);
        return setState("new");
      }
      if (!res.ok) throw new Error();
      setState((await res.json()) as CheckInResponse);
    } catch {
      setState("failed"); // keep the token: the network or our server had a problem, not the guest
    }
  }, []);

  useLayoutEffect(() => {
    rootRef.current?.removeAttribute("data-known"); // React has taken over from PRE_PAINT
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    void run().finally(() => setSettled(true));
  }, [run]);

  return (
    <div ref={rootRef} className="group" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      <div
        role="status"
        className={`fixed inset-0 z-50 flex-col items-center justify-center gap-8 bg-pitch ${
          state === "checking" ? "flex" : "hidden group-data-[known]:flex"
        }`}
      >
        <Logo height={120} />
        <p className="text-body-l text-cream">Checking you in…</p>
        <span aria-hidden="true" className="flex gap-2">
          {[0, 160, 320].map((ms) => (
            <span key={ms} className="h-2 w-2 animate-dot rounded-full bg-gold" style={{ animationDelay: `${ms}ms` }} />
          ))}
        </span>
      </div>

      {state === "new" || state === "checking" ? (
        children
      ) : (
        <>
          {state !== "failed" && state.fixture ? (
            <ScoreboardStrip
              label="Your team today"
              fixture={{ ...state.fixture, kickoffAt: new Date(state.fixture.kickoffAt) }}
            />
          ) : null}
          <section aria-labelledby="hero-title" className={`${linksColumn} pt-10`}>
            <h1 id="hero-title" className="break-words font-display text-hero font-black uppercase text-cream md:text-[70px]">
              {state === "failed" ? "Welcome back." : `Welcome, ${state.firstName}.`}
            </h1>
            <p className="mt-5 text-body-l text-cream/90">
              {state === "failed"
                ? "We couldn’t check you in just now. Check your connection and try again."
                : "Enjoy the game."}
            </p>
            {state === "failed" ? (
              <button type="button" onClick={run} className={`${btnPrimary} mt-8`}>
                Try again
              </button>
            ) : !state.jersey ? (
              <Link href={joinHref} className={`${btnPrimary} mt-8`}>
                Win a free jersey
              </Link>
            ) : null}
            <p className="mt-6 text-small text-sage">
              Not you?{" "}
              <Link href={joinHref} onClick={() => saveDeviceToken(null)} className={textLink}>
                Join with your details
              </Link>
            </p>
          </section>
        </>
      )}
      {settled ? <AnnouncementPopup /> : null}
    </div>
  );
}
