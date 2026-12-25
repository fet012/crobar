import { createHash, randomBytes } from "node:crypto";

/** Device token: 32 URL-safe characters (24 random bytes). Kept in localStorage as `crobar_device`. */
export function newDeviceToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Only the SHA-256 of a token is ever stored. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Shape check before hashing: avoids hashing arbitrary junk from the client. */
export function isDeviceTokenShape(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{32}$/.test(value);
}
