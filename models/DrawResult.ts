import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

const DrawResultSchema = new Schema(
  {
    drawId: { type: Schema.Types.ObjectId, ref: "Draw", required: true },
    entryId: { type: Schema.Types.ObjectId, ref: "DrawEntry", required: true },
    /** null after the winner deletes their details. */
    memberId: { type: Schema.Types.ObjectId, ref: "Member", default: null },
    /** Snapshot at draw time; replaced by "Deleted member" on erasure. */
    winnerName: { type: String, required: true, maxlength: 130 },
    drawnAt: { type: Date, required: true },
    drawnBy: { type: Schema.Types.ObjectId, ref: "StaffUser", required: true },
    witness: { type: String, required: true, trim: true, maxlength: 80 },
    entriesCount: { type: Number, required: true, min: 1 },
    /** Audit: SHA-256 of the sorted entry-id list, and the index chosen by crypto.randomInt. */
    entriesHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    chosenIndex: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["drawn", "contacted", "claimed", "expired"], default: "drawn" },
    redrawOf: { type: Schema.Types.ObjectId, ref: "DrawResult" },
  },
  { timestamps: true },
);

DrawResultSchema.index({ drawId: 1, drawnAt: -1 });

export type DrawResultDoc = InferSchemaType<typeof DrawResultSchema>;
export const DrawResult = defineModel("DrawResult", DrawResultSchema);
