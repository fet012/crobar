import type { Types } from "mongoose";
import { logFailure } from "../api";
import { esc, heading, layout, paragraph } from "./layout";
import { logEmail, reasonOf } from "./log";
import { sendEmail } from "./send";

/** Sent just before a member is removed. Never throws: a failed email must not stop the deletion. */
export async function sendDeleted(memberId: Types.ObjectId, to: string, firstName: string): Promise<void> {
  const title = `Goodbye for now, ${firstName}.`;
  const body = "We’ve deleted your details from Crobar: your name, contact details, shirt and visits. You won’t get any more emails from us.";
  try {
    await sendEmail({
      to,
      subject: "Your details have been deleted",
      ...layout({ memberId: null, preheader: body, html: heading(title) + paragraph(esc(body)), text: `${title}\n\n${body}` }),
      kind: "delete",
      memberId,
      dedupeKey: `delete:${memberId}`,
    });
  } catch (e) {
    logFailure("deletion email", e);
    await logEmail("FAILED", "delete", to, `Couldn't build the email: ${reasonOf(e)}`);
  }
}
