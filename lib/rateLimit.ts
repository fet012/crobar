import { RateLimit } from "@/models/RateLimit";
import { isDuplicateKey } from "./db";
import { sha256 } from "./tokens";

/**
 * Fixed-window counter in MongoDB with a TTL index (works on cPanel without Redis).
 * Ported from Indigo's lib/rateLimit.ts. Keys are hashed, so IPs and emails aren't stored in clear.
 * Caller must have called dbConnect().
 */
export async function rateLimit(opts: {
  bucket: string; // e.g. "join:ip"
  id: string | null; // IP, email…; null (unknown) is never limited
  limit: number;
  windowSec: number;
  now?: Date;
}): Promise<{ ok: boolean; remaining: number; retryAfterSec: number }> {
  const { bucket, id, limit, windowSec } = opts;
  if (!id) return { ok: true, remaining: limit, retryAfterSec: 0 };

  const now = (opts.now ?? new Date()).getTime();
  const windowStart = Math.floor(now / (windowSec * 1000)) * windowSec * 1000;
  const expiresAt = new Date(windowStart + windowSec * 1000);
  const key = sha256(`${bucket}:${id}:${windowStart}`);

  const bump = () =>
    RateLimit.findOneAndUpdate(
      { key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
      { upsert: true, new: true, projection: { count: 1 } },
    ).lean();

  let doc;
  try {
    doc = await bump();
  } catch (e) {
    if (!isDuplicateKey(e)) throw e;
    doc = await bump(); // two first-hits raced on the upsert; the second now finds the doc
  }
  const count = doc?.count ?? 1;
  const retryAfterSec = Math.max(1, Math.ceil((expiresAt.getTime() - now) / 1000));
  return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfterSec };
}

/**
 * Client IP: the RIGHTMOST X-Forwarded-For entry (the one our own proxy appended; the leftmost
 * can be forged by the client). Unknown → null → not rate-limited.
 */
export function clientIp(headers: Headers): string | null {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((s) => s.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return headers.get("x-real-ip")?.trim() || null;
}
