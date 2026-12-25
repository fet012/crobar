import { logFailure, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { unsubscribeAll } from "@/lib/preferences";
import { verifyMemberToken } from "@/lib/unsubscribe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Unsubscribe from everything: the one-click button in Gmail and others (RFC 8058), and the button on
 * the preferences page. POST only: link scanners open links with GET and must not unsubscribe anyone.
 * No rate limit: mail providers send these from a few shared addresses.
 */
export async function POST(req: Request) {
  try {
    const id = verifyMemberToken(new URL(req.url).searchParams.get("t"));
    if (!id) return reply({ error: "bad link" }, 400);
    await dbConnect();
    await unsubscribeAll(id);
    return reply({ ok: true });
  } catch (e) {
    logFailure("unsubscribe", e);
    return reply({ error: "server" }, 500);
  }
}
