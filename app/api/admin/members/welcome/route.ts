import { Types } from "mongoose";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { readBody, reply } from "@/lib/api";
import { isInDraw } from "@/lib/draw";
import { sendWelcome } from "@/lib/email/welcome";
import { objectId } from "@/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Send the welcome email again. */
export const POST = staffRoute("resend welcome", async (req) => {
  const parsed = objectId.safeParse((await readBody(req))?.id);
  if (!parsed.success) return badRequest();
  const id = new Types.ObjectId(parsed.data);
  const result = await sendWelcome(id, await isInDraw(id, new Date()), { again: true });
  if (result === "sent") return reply({ ok: true });
  return result === "skipped"
    ? badRequest("It was sent less than a minute ago.")
    : reply({ error: "The email couldn’t be sent. The reason is in email.log, next to server.js in cPanel." }, 502);
});
