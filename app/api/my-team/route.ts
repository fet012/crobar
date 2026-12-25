import { DEVICE_LIMIT, logFailure, readBody, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { memberByDevice } from "@/lib/memberDevice";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { Team } from "@/models/Team";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The team of the member on this device, for "My team" on What's on. Never logs a visit. */
export async function POST(req: Request) {
  try {
    await dbConnect();
    const limit = await rateLimit({ bucket: "team:ip", id: clientIp(req.headers), ...DEVICE_LIMIT });
    if (!limit.ok) return reply({ error: "busy" }, 429, { "Retry-After": String(limit.retryAfterSec) });
    const member = await memberByDevice((await readBody(req))?.token);
    if (!member) return reply({ error: "unknown device" }, 401);
    const team = await Team.findById(member.teamId, { slug: 1, shortName: 1 }).lean();
    return reply({ team: team && { slug: team.slug, shortName: team.shortName } });
  } catch (e) {
    logFailure("my team", e);
    return reply({ error: "server" }, 500);
  }
}
