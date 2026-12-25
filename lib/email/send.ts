import type { Types } from "mongoose";
import { Resend } from "resend";
import { EMAIL_KINDS, EmailSend } from "@/models/EmailSend";
import { Member } from "@/models/Member";
import { isDuplicateKey } from "../db";
import { oneClickUrl } from "../unsubscribe";

export type EmailKind = (typeof EMAIL_KINDS)[number];
export type SendResult = "sent" | "skipped" | "failed";

/** Marketing kinds and the member preference each one needs. Every other kind is transactional. */
const MARKETING: Partial<Record<EmailKind, "matchday" | "nights">> = { matchday: "matchday", change: "matchday", nights: "nights" };

type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: EmailKind;
  memberId: Types.ObjectId;
  /** Sent at most once per key. A failed send may be tried again with the same key. */
  dedupeKey: string;
};

/**
 * Every email goes through here. The unique dedupeKey is claimed before sending, so two runs can't
 * both send. Never throws: the outcome is returned and kept in EmailSend. No BCC, ever.
 * Caller must have called dbConnect().
 */
export async function sendEmail(e: Email, { timeoutMs = 8000 } = {}): Promise<SendResult> {
  const { memberId, kind, dedupeKey } = e;
  try {
    const pref = MARKETING[kind];
    if (pref) {
      const m = await Member.findById(memberId, { prefs: 1, consent: 1, emailOptOut: 1 }).lean();
      if (!m?.consent?.marketingAt || m.emailOptOut || !m.prefs?.[pref]) return "skipped";
    }
    if (!(await claim(memberId, kind, dedupeKey))) return "skipped";
  } catch (err) {
    console.error("[email] couldn't claim", kind, (err as Error)?.name);
    return "failed";
  }

  let result: { providerId?: string; error?: string };
  try {
    result = await deliver(e, timeoutMs);
  } catch (err) {
    result = { error: err instanceof Error ? err.message : "unknown error" };
  }
  const { providerId, error } = result;
  await EmailSend.updateOne(
    { dedupeKey },
    error === undefined
      ? { $set: { status: "sent", providerId, sentAt: new Date() }, $unset: { error: 1 } }
      : { $set: { status: "failed", error: withoutAddresses(error).slice(0, 500) } },
  ).catch(() => console.error("[email] couldn't record the result", kind));
  return error === undefined ? "sent" : "failed";
}

/** True if this call now owns the key: it's new, or its last attempt failed. */
async function claim(memberId: Types.ObjectId, kind: EmailKind, dedupeKey: string): Promise<boolean> {
  const claimed = { status: "claimed" as const, claimedAt: new Date() };
  try {
    await EmailSend.create({ memberId, kind, dedupeKey, attempts: 1, ...claimed });
    return true;
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return !!(await EmailSend.findOneAndUpdate({ dedupeKey, status: "failed" }, { $set: claimed, $inc: { attempts: 1 } }));
  }
}

async function deliver(e: Email, timeoutMs: number): Promise<{ providerId?: string; error?: string }> {
  const { RESEND_API_KEY: key, EMAIL_FROM: from, EMAIL_REPLY_TO: replyTo } = process.env;
  if (!key || !from) return { error: "RESEND_API_KEY or EMAIL_FROM is not set" };

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<{ error: string }>((r) => (timer = setTimeout(() => r({ error: "timeout" }), timeoutMs)));
  const send = new Resend(key).emails
    .send(
      {
        from,
        to: e.to,
        subject: e.subject,
        html: e.html,
        text: e.text,
        ...(replyTo ? { replyTo } : {}),
        // A deleted member has nothing left to unsubscribe from.
        ...(e.kind === "delete"
          ? {}
          : {
              headers: {
                "List-Unsubscribe": `<${oneClickUrl(e.memberId)}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
            }),
      },
      // If a timed-out send did go through, Resend won't send the retry a second time.
      { idempotencyKey: e.dedupeKey },
    )
    .then(({ data, error }) => (error ? { error: `${error.name}: ${error.message}` } : { providerId: data?.id }));
  try {
    return await Promise.race([send, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const withoutAddresses = (s: string) => s.replace(/[^\s<>"']+@[^\s<>"']+/g, "[address]");
