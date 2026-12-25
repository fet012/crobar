import { Draw, DrawEntry, EmailSend, Erasure, Member, Visit } from "@/models";
import { sendDeleted } from "./email/deleted";
import { sha256 } from "./tokens";

/**
 * Remove a member for good (brief §11). The member goes last, so if anything fails halfway it can
 * simply be run again. Returns false if there is no such member.
 */
export async function deleteMember(id: string, by: string): Promise<boolean> {
  const m = await Member.findById(id, { email: 1, phone: 1, firstName: 1 }).lean();
  if (!m) return false;
  await sendDeleted(m._id, m.email, m.firstName);

  const drawn = await Draw.distinct("_id", { status: "drawn" });
  await DrawEntry.deleteMany({ memberId: m._id, drawId: { $nin: drawn } });
  // Entries in finished draws stay so the result can be audited, without the phone number.
  for (const e of await DrawEntry.find({ memberId: m._id }, { _id: 1 }).lean()) {
    await DrawEntry.updateOne({ _id: e._id }, { $set: { phone: `deleted:${e._id}` } });
  }
  await Visit.deleteMany({ memberId: m._id });
  await EmailSend.updateMany({ memberId: m._id }, { $set: { memberId: null } });
  await Erasure.create({ emailHash: sha256(m.email), phoneHash: sha256(m.phone), at: new Date(), by });
  await Member.deleteOne({ _id: m._id });
  return true;
}
