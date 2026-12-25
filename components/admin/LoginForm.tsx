"use client";

import { useState } from "react";
import { btnPrimary } from "@/lib/ui";

const field = "mt-2 h-14 w-full rounded-panel border border-line bg-turf px-4 text-body text-cream hover:border-sage focus:border-gold";

export function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      if (res.ok) return window.location.assign("/admin");
      setError(((await res.json()) as { error?: string }).error ?? "Something went wrong. Try again.");
    } catch {
      setError("No connection. Check it and try again.");
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-6">
      <label className="block text-body font-medium text-cream">
        Email
        <input name="email" type="email" autoComplete="username" autoCapitalize="none" required className={field} />
      </label>
      <label className="mt-5 block text-body font-medium text-cream">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={field} />
      </label>
      <div role="alert">{error ? <p className="mt-5 border-l-4 border-flag bg-turf px-4 py-3 text-body text-cream">{error}</p> : null}</div>
      <button type="submit" disabled={busy} className={`${btnPrimary} mt-6`}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
