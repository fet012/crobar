import type { Types } from "mongoose";
import { Resend } from "resend";
import { EMAIL_KINDS, EmailSend } from "@/models/EmailSend";
import { Member } from "@/models/Member";
import { isDuplicateKey } from "../db";
import { lagosDate } from "../lagos";
import { oneClickUrl } from "../unsubscribe";
import { logEmail, reasonOf } from "./log";
import { withoutAddresses } from "./mask";
import { marketingBlocked } from "./ready";

export type EmailKind = (typeof EMAIL_KINDS)[number];
export type SendResult = "sent" | "skipped" | "failed";

/** Marketing kinds and the member preference each one needs. Every other kind is transactional. */
const MARKETING: Partial<Record<EmailKind, "matchday" | "nights">> = { matchday: "matchday", change: "matchday", nights: "nights" };

/** Tries for one marketing or welcome email before the scheduled job gives up on it. */
export const MAX_ATTEMPTS = 4;
/** Marketing emails per member in any 7 days. */
const WEEKLY_CAP = 4;

type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  kind: EmailKind;
  memberId: Types.ObjectId;
  /** Sent at most once per key. A failed send may be tried again with the same key. */
  dedupeKey: string;
  fixtureIds?: Types.ObjectId[];
};

/** Has this member had any email from us today (Lagos time)? */
export const emailedToday = async (memberId: Types.ObjectId, now = new Date(), exceptKey?: string): Promise<boolean> =>
  !!(await EmailSend.exists({
    memberId,
    status: { $in: ["claimed", "sent"] },
    claimedAt: { $gte: new Date(`${lagosDate(now)}T00:00:00+01:00`) },
    ...(exceptKey ? { dedupeKey: { $ne: exceptKey } } : {}),
  }));

/** Consent, the right tick, and the owner's rule: never more than one email a day to the same fan. */
async function mayMarket(e: Email, pref: "matchday" | "nights", now: Date): Promise<boolean> {
  if (marketingBlocked()) return false;
  const m = await Member.findById(e.memberId, { prefs: 1, consent: 1, emailOptOut: 1, createdAt: 1 }).lean();
  if (!m?.consent?.marketingAt || m.emailOptOut || !m.prefs?.[pref]) return false;
  // Their welcome email may still be on its way, and that's today's email.
  if (now.getTime() - m.createdAt.getTime() < 10 * 60_000) return false;
  if (await emailedToday(e.memberId, now, e.dedupeKey)) return false;
  const thisWeek = await EmailSend.countDocuments({
    memberId: e.memberId,
    kind: { $in: Object.keys(MARKETING) },
    status: { $in: ["claimed", "sent"] },
    claimedAt: { $gt: new Date(now.getTime() - 7 * 864e5) },
  });
  return thisWeek < WEEKLY_CAP;
}

/**
 * Every email goes through here. The unique dedupeKey is claimed before sending, so two runs can't
 * both send. Never throws: the outcome is returned and kept in EmailSend. No BCC, ever.
 * Caller must have called dbConnect().
 */
export async function sendEmail(e: Email, { timeoutMs = 8000 } = {}): Promise<SendResult> {
  const { kind, dedupeKey } = e;
  try {
    const pref = MARKETING[kind];
    const now = new Date();
    if (pref && !(await mayMarket(e, pref, now))) return "skipped";
    if (!(await claim(e, !!pref, now))) return "skipped";
  } catch (err) {
    console.error("[email] couldn't claim", kind, (err as Error)?.name);
    await logEmail("FAILED", kind, e.to, `Couldn't record it in the database: ${reasonOf(err)}`);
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
  await (error === undefined ? logEmail("SENT", kind, e.to, providerId && `Resend id ${providerId}`) : logEmail("FAILED", kind, e.to, error));
  return error === undefined ? "sent" : "failed";
}

/**
 * True if this call now owns the key: it's new, or its last attempt failed. For marketing it must also
 * win the member's one slot for the day, which a unique index decides even when two runs overlap.
 */
async function claim({ memberId, kind, dedupeKey, fixtureIds = [] }: Email, marketing: boolean, now: Date): Promise<boolean> {
  const claimed = {
    status: "claimed" as const,
    claimedAt: now,
    fixtureIds,
    ...(marketing ? { capDay: `${memberId}:${lagosDate(now)}` } : {}),
  };
  try {
    await EmailSend.create({ memberId, kind, dedupeKey, attempts: 1, ...claimed });
    return true;
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
  }
  try {
    const retry = { dedupeKey, status: "failed" as const, ...(marketing ? { attempts: { $lt: MAX_ATTEMPTS } } : {}) };
    return !!(await EmailSend.findOneAndUpdate(retry, { $set: claimed, $inc: { attempts: 1 } }));
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;
    return false; // something else took today's slot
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

