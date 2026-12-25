"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Call an admin route. Throws an Error whose message can be shown. Signed out → the sign-in page. */
export async function adminFetch<T>(path: string, init?: { method: string; body?: unknown; signal?: AbortSignal }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin/${path}`, {
      method: init?.method ?? "GET",
      signal: init?.signal,
      ...(init?.body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) }),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new Error("No connection. Check it and try again.");
  }
  if (res.status === 401) window.location.assign("/admin/login");
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

/** Loads `path`, and again whenever it changes. The last result stays on screen while the next one loads. */
export function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const latest = useRef<AbortController>();

  const reload = useCallback(async () => {
    latest.current?.abort();
    const mine = (latest.current = new AbortController());
    setLoading(true);
    try {
      const next = await adminFetch<T>(path, { method: "GET", signal: mine.signal });
      if (mine.signal.aborted) return;
      setData(next);
      setError("");
    } catch (e) {
      if (mine.signal.aborted) return;
      setError((e as Error).message);
    }
    setLoading(false);
  }, [path]);

  useEffect(() => {
    void reload();
    return () => latest.current?.abort();
  }, [reload]);

  return { data, error, loading, reload };
}
