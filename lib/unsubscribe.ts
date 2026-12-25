import { createHmac, timingSafeEqual } from "node:crypto";
import { appUrl } from "./appUrl";

// Signed links to a member's email preferences: "<member id>.<HMAC>". They don't expire, so the
// unsubscribe link in an old email keeps working. The id is used instead of the email address so
// no personal data ends up in URLs or server logs.

function secret(): string {
  const s = process.env.UNSUBSCRIBE_SECRET || process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("UNSUBSCRIBE_SECRET is not set");
  return "crobar-development-only";
}

const sign = (id: string) => createHmac("sha256", secret()).update(`unsubscribe:${id}`).digest("base64url");

export function memberToken(memberId: unknown): string {
  const id = String(memberId);
  return `${id}.${sign(id)}`;
}

/** The member id, or null if the token wasn't signed by us. */
export function verifyMemberToken(token: unknown): string | null {
  const [, id, sig] = (typeof token === "string" && /^([a-f\d]{24})\.([\w-]{43})$/.exec(token)) || [];
  if (!id) return null;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(sign(id))) ? id : null;
}

/** Path of the preferences page for this member. */
export const preferencesPath = (memberId: unknown) => `/unsubscribe?t=${memberToken(memberId)}`;

/** One-click address for the List-Unsubscribe header (POST only). */
export const oneClickUrl = (memberId: unknown) => `${appUrl()}/api/unsubscribe?t=${memberToken(memberId)}`;
