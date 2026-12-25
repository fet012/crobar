import { useSyncExternalStore } from "react";

// This browser's device token (localStorage). Storage can be blocked, so nothing here may throw.
export const DEVICE_KEY = "crobar_device";
const CHANGED = "crobar-device";

export function readDeviceToken(): string | undefined {
  try {
    return localStorage.getItem(DEVICE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function saveDeviceToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(DEVICE_KEY, token);
    else localStorage.removeItem(DEVICE_KEY);
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    // Private mode or blocked storage: the guest has joined all the same.
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The token, kept in step with storage. undefined on the server and for guests. */
export function useDeviceToken(): string | undefined {
  return useSyncExternalStore(subscribe, readDeviceToken, () => undefined);
}

/** POST { token } to one of our device routes. Gives up after 8 seconds. */
export async function postDevice(url: string, token: string): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    return await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      signal: abort.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
