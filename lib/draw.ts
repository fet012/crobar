import type { Types } from "mongoose";
import { Draw } from "@/models/Draw";
import { DrawEntry } from "@/models/DrawEntry";
import { Settings } from "@/models/Settings";
import { isDuplicateKey } from "./db";

/** The draw taking entries right now, or null. Off until an admin switches it on (brief §11). */
export async function currentDraw(now: Date) {
  const settings = await Settings.findOne({ key: "global" }).lean();
  if (!settings?.drawEnabled) return null;
  return Draw.findOne({ status: "open", opensAt: { $lte: now }, endsAt: { $gt: now } }).sort({ endsAt: 1 }).lean();
}

/** True if this member has an entry in the draw that's open now. */
export async function isInDraw(memberId: Types.ObjectId, now: Date): Promise<boolean> {
  const draw = await currentDraw(now);
  return !!draw && !!(await DrawEntry.exists({ drawId: draw._id, memberId }));
}

/** One entry per member and per phone, enforced by unique indexes. True if this member has an entry. */
export async function enterDraw(drawId: Types.ObjectId, memberId: Types.ObjectId, phone: string): Promise<boolean> {
  try {
    await DrawEntry.create({ drawId, memberId, phone });
    return true;
  } catch (e) {
    if (!isDuplicateKey(e)) throw e;
    return !!(await DrawEntry.exists({ drawId, memberId })); // false = another member used this phone
  }
}
