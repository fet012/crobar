import { Member } from "@/models/Member";
import { isDeviceTokenShape, sha256 } from "./tokens";

/** The member this device token belongs to (marking the device as just used), or null. */
export async function memberByDevice(token: unknown, now = new Date()) {
  if (!isDeviceTokenShape(token)) return null;
  return Member.findOneAndUpdate(
    { "deviceTokens.hash": sha256(token) },
    { $set: { "deviceTokens.$.lastSeenAt": now } },
    { new: true, projection: { firstName: 1, teamId: 1, visitCount: 1, "shirt.name": 1 } },
  ).lean();
}
