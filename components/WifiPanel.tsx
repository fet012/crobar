"use client";

import { useState } from "react";
import { textLink } from "@/lib/ui";
import type { WifiDetails } from "@/lib/wifi";

/** Network name, password and "Copy password". Without details (not set up yet): ask the staff. */
export function WifiPanel({ wifi }: { wifi: WifiDetails | null }) {
  const [copied, setCopied] = useState(false);
  if (!wifi) return <p className="mt-1 text-body text-sage">Ask any of our staff for the Wi-Fi password.</p>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(wifi.password);
      setCopied(true);
    } catch {
      // Clipboard blocked: the password is on screen and can be selected by hand.
    }
  };
  return (
    <>
      <dl className="mt-2 text-body">
        <dt className="text-sage">Network</dt>
        <dd className="select-all break-words font-medium text-cream">{wifi.name}</dd>
        <dt className="mt-2 text-sage">Password</dt>
        <dd className="select-all break-words font-medium text-cream">{wifi.password}</dd>
      </dl>
      <button type="button" onClick={copy} className={`${textLink} mt-2 min-h-11 text-body`}>
        <span aria-live="polite">{copied ? "Copied" : "Copy password"}</span>
      </button>
    </>
  );
}
