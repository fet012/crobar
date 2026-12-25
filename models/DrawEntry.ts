import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// One entry per person per draw, enforced by the database on BOTH member and phone
// (Indigo's phone check was not race-safe: lesson 8).
const DrawEntrySchema = new Schema(
  {
    drawId: { type: Schema.Types.ObjectId, ref: "Draw", required: true },
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    /** E.164 */
    phone: { type: String, required: true },
  },
  { timestamps: true },
);

DrawEntrySchema.index({ drawId: 1, memberId: 1 }, { unique: true });
DrawEntrySchema.index({ drawId: 1, phone: 1 }, { unique: true });
DrawEntrySchema.index({ memberId: 1 });

export type DrawEntryDoc = InferSchemaType<typeof DrawEntrySchema>;
export const DrawEntry = defineModel("DrawEntry", DrawEntrySchema);
