import { appendFile, rename, stat } from "node:fs/promises";
import { formatDateTime } from "../lagos";
import { maskEmail, withoutAddresses } from "./mask";

// A plain text file of every email that went out or failed, because cPanel hides the app's console output.
// It sits next to server.js (never in public/). Addresses are masked, and email text and keys are never written.

const MAX_BYTES = 1_000_000;
const NEEDED = ["RESEND_API_KEY", "EMAIL_FROM", "UNSUBSCRIBE_SECRET"] as const;

/** Joined this way so the build doesn't try to bundle the file. */
export const logFile = () => process.env.EMAIL_LOG_FILE || [process.cwd(), "email.log"].join("/");

/** Names of missing settings, never their values. */
const missing = () =>
  NEEDED.filter((k) => !process.env[k] && (k !== "UNSUBSCRIBE_SECRET" || (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET)));

/** Add a line. Never throws: a full disk must not stop an email or a sign-up. */
export async function logEmail(outcome: "SENT" | "FAILED", kind: string, to: string | null, detail = ""): Promise<void> {
  const gaps = outcome === "FAILED" ? missing() : [];
  const text = withoutAddresses(detail).replace(/\s+/g, " ").slice(0, 500);
  const line = [formatDateTime(new Date()), outcome, kind, to ? maskEmail(to) : "-", text, gaps.length ? `(missing settings: ${gaps.join(", ")})` : ""]
    .filter(Boolean)
    .join(" | ");
  try {
    const file = logFile();
    const size = await stat(file).then((s) => s.size, () => 0);
    if (size > MAX_BYTES) await rename(file, `${file}.old`).catch(() => undefined); // keeps one older file
    await appendFile(file, `${line}\n`, { mode: 0o600 });
  } catch (e) {
    console.error("[email log] couldn't write", (e as { code?: string })?.code);
  }
}

export const reasonOf = (e: unknown) => (e instanceof Error ? e.message : "unknown error");
