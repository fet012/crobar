import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// Last runs per cron job, shown in admin so silent cron failures are visible (Indigo lesson 2).
const CronRunSchema = new Schema({
  job: { type: String, enum: ["fixtures", "matchday", "nights", "retention"], required: true },
  at: { type: Date, required: true },
  ok: { type: Boolean, required: true },
  durationMs: Number,
  result: Schema.Types.Mixed,
  error: { type: String, maxlength: 500 },
});

CronRunSchema.index({ job: 1, at: -1 });
// Keep 90 days of history.
CronRunSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export type CronRunDoc = InferSchemaType<typeof CronRunSchema>;
export const CronRun = defineModel("CronRun", CronRunSchema);
