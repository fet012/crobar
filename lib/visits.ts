import type { Types } from "mongoose";
import { Member } from "@/models/Member";
import { Visit } from "@/models/Visit";
import { isDuplicateKey } from "./db";
import { lagosDate } from "./lagos";

/**
 * One visit per member per Lagos day (unique index). A repeat the same day changes nothing.
 * Returns the new visit count, or null if today was already logged.
 */
export async function recordVisit(
  memberId: Types.ObjectId,
  now: Date,
  method: "join" | "token" | "staff",
  loggedBy?: Types.ObjectId,
): Promise<number | null> {
  try {
    await Visit.create({ memberId, at: now, lagosDate: lagosDate(now), method, loggedBy });
  } catch (e) {
    if (isDuplicateKey(e)) return null;
    throw e;
  }
  const m = await Member.findOneAndUpdate(
    { _id: memberId },
    { $inc: { visitCount: 1 }, $min: { firstVisitAt: now }, $max: { lastVisitAt: now } },
    { new: true, projection: { visitCount: 1 } },
  ).lean();
  return m?.visitCount ?? 1;
}
