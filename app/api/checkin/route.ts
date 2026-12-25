import { DEVICE_LIMIT, logFailure, readBody, reply } from "@/lib/api";
import { checkIn } from "@/lib/checkIn";
import { dbConnect } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 401 means "forget this token"; any other error means "keep it and try again". */
export async function POST(req: Request) {
  try {
    await dbConnect();
    const limit = await rateLimit({ bucket: "checkin:ip", id: clientIp(req.headers), ...DEVICE_LIMIT });
    if (!limit.ok) return reply({ error: "busy" }, 429, { "Retry-After": String(limit.retryAfterSec) });
    const result = await checkIn((await readBody(req))?.token);
    return result ? reply(result) : reply({ error: "unknown device" }, 401);
  } catch (e) {
    logFailure("checkin", e);
    return reply({ error: "server" }, 500);
  }
}
