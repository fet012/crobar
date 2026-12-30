"use client";

import { useRef, useState } from "react";
import { WifiPanel } from "@/components/WifiPanel";
import { postDevice, saveDeviceToken, useDeviceToken } from "@/lib/device";
import { textLink } from "@/lib/ui";
import type { WifiDetails } from "@/lib/wifi";
import { IconWifi } from "./icons";
import { LinkRow } from "./LinkRow";

type State = "loading" | "error" | { wifi: WifiDetails | null };

/**
 * "Free Wi-Fi" row, only on `/?from=qr`. Members get a bottom sheet with the details; everyone else is sent to join.
 * Native <dialog> + showModal(): focus trap, Esc to close, focus returns to the row.
 */
export function WifiRow({ joinHref }: { joinHref: string }) {
  const token = useDeviceToken();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>("loading");

  if (!token) {
    return <LinkRow href={joinHref} icon={<IconWifi />} label="Free Wi-Fi" hint="Join the squad to get the Wi-Fi password." />;
  }

  const load = async () => {
    setState("loading");
    try {
      const res = await postDevice("/api/wifi", token);
      if (res.status === 401) return saveDeviceToken(null); // unknown device: the row turns into "join"
      if (!res.ok) throw new Error();
      setState((await res.json()) as { wifi: WifiDetails | null });
    } catch {
      setState("error");
    }
  };
  const open = () => {
    dialogRef.current?.showModal();
    void load();
  };

  return (
    <>
      <LinkRow onClick={open} icon={<IconWifi />} label="Free Wi-Fi" hint="Tap for the password." />
      <dialog
        ref={dialogRef}
        aria-labelledby="wifi-sheet-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="mx-auto mb-0 mt-auto w-full max-w-links rounded-t-panel bg-turf p-0 text-cream backdrop:bg-pitch-deep/80 open:animate-sheet-in"
      >
        <div className="px-5 pb-8 pt-4">
          <div className="flex items-center justify-between gap-4">
            <h2 id="wifi-sheet-title" className="font-display text-h2 font-extrabold">
              Crobar Wi-Fi
            </h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="press -mr-3 inline-flex h-12 items-center px-3 text-body font-medium hover:text-gold"
            >
              Close
            </button>
          </div>
          <div aria-live="polite" className="min-h-[164px]">
            {state === "loading" ? (
              <p className="mt-1 text-body text-sage">Getting the password…</p>
            ) : state === "error" ? (
              <p className="mt-1 text-body text-cream">
                We couldn’t get the password.{" "}
                <button type="button" onClick={load} className={`${textLink} min-h-11`}>
                  Try again
                </button>
              </p>
            ) : (
              <WifiPanel wifi={state.wifi} />
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
