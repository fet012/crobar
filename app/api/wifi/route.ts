import { DEVICE_LIMIT, logFailure, readBody, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { memberByDevice } from "@/lib/memberDevice";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { wifiDetails } from "@/lib/wifi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Wi-Fi details for members only. Never logs a visit. */
export async function POST(req: Request) {
  try {
    await dbConnect();
    const limit = await rateLimit({ bucket: "wifi:ip", id: clientIp(req.headers), ...DEVICE_LIMIT });
    if (!limit.ok) return reply({ error: "busy" }, 429, { "Retry-After": String(limit.retryAfterSec) });
    const member = await memberByDevice((await readBody(req))?.token);
    return member ? reply({ wifi: wifiDetails() }) : reply({ error: "unknown device" }, 401);
  } catch (e) {
    logFailure("wifi", e);
    return reply({ error: "server" }, 500);
  }
}
