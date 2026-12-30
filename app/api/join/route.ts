import { logFailure, readBody, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { fieldErrors, JOIN_MISMATCH, JOIN_SERVER_ERROR, joinSchema, type JoinErrorResponse, type JoinResponse } from "@/lib/join";
import { joinMember, NotThisMemberError, TeamUnavailableError } from "@/lib/joinMember";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { wifiDetails } from "@/lib/wifi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await dbConnect();
    const limit = await rateLimit({ bucket: "join:ip", id: clientIp(req.headers), limit: 30, windowSec: 600 });
    if (!limit.ok) {
      return reply(
        { error: "Lots of people joining from this network. Give it a minute and try again." },
        429,
        { "Retry-After": String(limit.retryAfterSec) },
      );
    }

    const body = await readBody(req);
    if (!body) return reply({ error: JOIN_SERVER_ERROR }, 400);
    const parsed = joinSchema.safeParse(body);
    if (!parsed.success) return reply({ fields: fieldErrors(parsed.error) } satisfies JoinErrorResponse, 400);

    const result = await joinMember(parsed.data, { deviceToken: body.deviceToken });
    return reply({ ...result, wifi: parsed.data.from === "qr" ? wifiDetails() : null } satisfies JoinResponse);
  } catch (e) {
    if (e instanceof TeamUnavailableError) return reply({ fields: { teamSlug: "Pick your team." } }, 400);
    if (e instanceof NotThisMemberError) return reply({ error: JOIN_MISMATCH }, 409);
    logFailure("join", e);
    return reply({ error: JOIN_SERVER_ERROR }, 500);
  }
}
