import { Schema, type InferSchemaType } from "mongoose";
import { SHIRT_NAME_MAX, SHIRT_NAME_RE } from "@/lib/validators";
import { defineModel } from "./_shared";

export const MAX_DEVICES = 3;

const DeviceTokenSchema = new Schema(
  {
    /** SHA-256 of the device token. The token itself is never stored. */
    hash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    addedAt: { type: Date, required: true },
    lastSeenAt: { type: Date, required: true },
  },
  { _id: false },
);

const MemberSchema = new Schema(
  {
    /** One "Full name" field on the form (owner's decision). */
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    /** First word of fullName, for greetings ("You're in, Ade."). Set by the join API. */
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    /** E.164 */
    phone: { type: String, required: true, match: /^\+[1-9]\d{6,14}$/, index: true },
    phoneCountry: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
    teamId: { type: Schema.Types.ObjectId, ref: "Team", required: true, index: true },
    /** Only for people who joined at Crobar. The normal link is for match-day alerts, with no jersey. */
    shirt: {
      name: { type: String, maxlength: SHIRT_NAME_MAX, match: SHIRT_NAME_RE },
      number: { type: Number, min: 0, max: 99 },
      status: { type: String, enum: ["pending", "approved", "rejected"] },
      rejectReason: { type: String, maxlength: 200 },
      reviewedBy: { type: Schema.Types.ObjectId, ref: "StaffUser" },
      reviewedAt: Date,
    },
    /** Their own code, "ADE-9" (`lib/memberCode.ts`). Never changes. Empty for members who joined before codes. */
    code: { type: String, maxlength: 30, match: /^[A-Z]{1,12}-\d{1,2}(-\d+)?$/ },
    consent: {
      privacyAt: { type: Date, required: true },
      privacyVersion: { type: String, required: true },
      age18At: { type: Date, required: true },
      marketingAt: Date,
      marketingVersion: String,
    },
    /** matchday = the optional "Tell me when my team plays" box. nights needs its own opt-in (not on the form yet). */
    prefs: {
      matchday: { type: Boolean, default: false },
      nights: { type: Boolean, default: false },
    },
    emailOptOut: { type: Boolean, default: false },
    unsubscribedAt: Date,
    deviceTokens: {
      type: [DeviceTokenSchema],
      default: [],
      validate: { validator: (v: unknown[]) => v.length <= MAX_DEVICES, message: `At most ${MAX_DEVICES} devices` },
    },
    source: { type: String, enum: ["qr", "home"], required: true },
    visitCount: { type: Number, default: 0, min: 0 },
    firstVisitAt: Date,
    lastVisitAt: Date,
    welcomeEmail: { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
  },
  { timestamps: true },
);

// A device token belongs to exactly one member. Partial filter so members with no devices
// (empty array) don't collide on a null key.
MemberSchema.index(
  { "deviceTokens.hash": 1 },
  { unique: true, partialFilterExpression: { "deviceTokens.hash": { $exists: true } } },
);
MemberSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: "string" } } });
MemberSchema.index({ createdAt: -1 });
MemberSchema.index({ lastVisitAt: -1 });
MemberSchema.index({ "shirt.status": 1 });
// Match-day audience lookup: members of a team who want match-day emails.
MemberSchema.index({ teamId: 1, "prefs.matchday": 1, emailOptOut: 1 });

export type MemberDoc = InferSchemaType<typeof MemberSchema>;
export const Member = defineModel("Member", MemberSchema);
