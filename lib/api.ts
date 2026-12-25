// Small helpers shared by the public API routes.
const MAX_BODY = 10_000;

/** JSON response that is never cached: these replies hold tokens, names and the Wi-Fi password. */
export function reply(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/** The request body as an object, or null if it's too big, not JSON or not an object. */
export async function readBody(req: Request, max = MAX_BODY): Promise<Record<string, unknown> | null> {
  const raw = await req.text();
  if (raw.length > max) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Name and code only: database messages can contain a guest's email. */
export function logFailure(where: string, e: unknown): void {
  const { name, code } = (e ?? {}) as { name?: string; code?: unknown };
  console.error(`[${where}] failed`, { name, code });
}

/** Limit for device-token routes. High, because everyone on the bar's Wi-Fi shares one IP. */
export const DEVICE_LIMIT = { limit: 600, windowSec: 600 };
