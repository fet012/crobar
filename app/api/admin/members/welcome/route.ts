import { Types } from "mongoose";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { readBody, reply } from "@/lib/api";
import { currentDraw } from "@/lib/draw";
import { sendWelcome } from "@/lib/email/welcome";
import { objectId } from "@/lib/validators";
import { DrawEntry } from "@/models/DrawEntry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Send the welcome email again. */
export const POST = staffRoute("resend welcome", async (req) => {
  const parsed = objectId.safeParse((await readBody(req))?.id);
  if (!parsed.success) return badRequest();
  const id = new Types.ObjectId(parsed.data);
  const draw = await currentDraw(new Date());
  const inDraw = !!draw && !!(await DrawEntry.exists({ drawId: draw._id, memberId: id }));
  const result = await sendWelcome(id, inDraw, { again: true });
  if (result === "sent") return reply({ ok: true });
  return result === "skipped"
    ? badRequest("It was sent less than a minute ago.")
    : reply({ error: "The email couldn’t be sent. Check the email settings." }, 502);
});
