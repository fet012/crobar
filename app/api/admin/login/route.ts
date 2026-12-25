import { logFailure, readBody, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { checkPassword, createSession, sessionCookie } from "@/lib/staff";
import { email } from "@/lib/validators";
import { StaffUser } from "@/models/StaffUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const wrong = () => reply({ error: "Wrong email or password." }, 401);
const WINDOW = 15 * 60;

export async function POST(req: Request) {
  try {
    await dbConnect();
    const body = await readBody(req);
    const address = email.safeParse(body?.email);
    const plain = body?.password;

    const byIp = await rateLimit({ bucket: "login:ip", id: clientIp(req.headers), limit: 20, windowSec: WINDOW });
    const byEmail = address.success
      ? await rateLimit({ bucket: "login:email", id: address.data, limit: 10, windowSec: WINDOW })
      : null;
    const blocked = !byIp.ok ? byIp : byEmail && !byEmail.ok ? byEmail : null;
    if (blocked) {
      return reply({ error: "Too many tries. Wait 15 minutes and try again." }, 429, { "Retry-After": String(blocked.retryAfterSec) });
    }
    if (!address.success || typeof plain !== "string" || !plain) return wrong();

    const staff = await checkPassword(address.data, plain);
    if (!staff) return wrong();
    const token = await createSession(staff);
    await StaffUser.updateOne({ _id: staff._id }, { $set: { lastLoginAt: new Date() } });
    return reply({ ok: true }, 200, { "Set-Cookie": sessionCookie(token) });
  } catch (e) {
    logFailure("login", e);
    return reply({ error: "Something went wrong. Try again." }, 500);
  }
}
