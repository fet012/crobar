import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// Singleton: always read/write the document with key "global".
const SettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "global", enum: ["global"] },
    /** Draw stays hidden from guests until the LSLGA permit is confirmed (brief §11). */
    drawEnabled: { type: Boolean, default: false },
    /** Audit trail for the draw switch (admin only). */
    drawSwitchLog: {
      type: [
        new Schema(
          {
            value: Boolean,
            by: { type: Schema.Types.ObjectId, ref: "StaffUser" },
            at: Date,
            permitRef: String,
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "StaffUser" },
  },
  { timestamps: true },
);

export type SettingsDoc = InferSchemaType<typeof SettingsSchema>;
export const Settings = defineModel("Settings", SettingsSchema);

/** Read the singleton, creating it with defaults on first use. Caller must have called dbConnect(). */
export async function getSettings() {
  return Settings.findOneAndUpdate(
    { key: "global" },
    { $setOnInsert: { key: "global" } },
    { upsert: true, new: true },
  ).lean();
}
