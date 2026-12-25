import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

export const EMAIL_KINDS = ["welcome", "matchday", "change", "nights", "winner", "delete"] as const;

// One row per email attempt. The unique dedupeKey is the claim-before-send lock:
// insert { status: "claimed" } first; a duplicate-key error means someone else already claimed it.
// Never store the email body or API keys here.
const EmailSendSchema = new Schema(
  {
    /** null once the member is deleted (row kept for counts). */
    memberId: { type: Schema.Types.ObjectId, ref: "Member", default: null },
    kind: { type: String, enum: EMAIL_KINDS, required: true },
    /** e.g. "matchday:<memberId>:<lagosDate>", "change:<memberId>:<fixtureId>", "nights:<memberId>:<Monday's date>" */
    dedupeKey: { type: String, required: true, unique: true, maxlength: 200 },
    /**
     * "<memberId>:<Lagos date sent>", on match-day and other marketing emails only. Unique: this is what
     * guarantees a fan never gets two in a day (owner's rule).
     */
    capDay: { type: String, maxlength: 40 },
    fixtureIds: { type: [Schema.Types.ObjectId], ref: "Fixture", default: [] },
    status: { type: String, enum: ["claimed", "sent", "failed", "skipped"], required: true },
    providerId: { type: String, maxlength: 120 },
    error: { type: String, maxlength: 500 },
    attempts: { type: Number, default: 0 },
    claimedAt: Date,
    sentAt: Date,
  },
  { timestamps: true },
);

EmailSendSchema.index({ capDay: 1 }, { unique: true, partialFilterExpression: { capDay: { $type: "string" } } });
EmailSendSchema.index({ fixtureIds: 1 });
EmailSendSchema.index({ kind: 1, createdAt: -1 });
EmailSendSchema.index({ status: 1, createdAt: -1 });
// Frequency cap: marketing emails per member in the last 7 days.
EmailSendSchema.index({ memberId: 1, createdAt: -1 });

export type EmailSendDoc = InferSchemaType<typeof EmailSendSchema>;
export const EmailSend = defineModel("EmailSend", EmailSendSchema);
