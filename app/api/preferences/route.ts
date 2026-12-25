import { logFailure, readBody, reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { preferencesSchema, savePreferences } from "@/lib/preferences";
import { verifyMemberToken } from "@/lib/unsubscribe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readBody(req);
    const id = verifyMemberToken(body?.t);
    const prefs = preferencesSchema.safeParse(body);
    if (!id || !prefs.success) return reply({ error: "bad request" }, 400);
    await dbConnect();
    return (await savePreferences(id, prefs.data)) ? reply({ ok: true }) : reply({ error: "not found" }, 400);
  } catch (e) {
    logFailure("preferences", e);
    return reply({ error: "server" }, 500);
  }
}
