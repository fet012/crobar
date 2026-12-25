import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// Every export writes an audit line (brief §8).
const ExportLogSchema = new Schema({
  by: { type: Schema.Types.ObjectId, ref: "StaffUser", required: true },
  kind: { type: String, enum: ["members", "visits", "reviews"], required: true },
  rows: { type: Number, required: true, min: 0 },
  at: { type: Date, required: true },
});

ExportLogSchema.index({ at: -1 });

export type ExportLogDoc = InferSchemaType<typeof ExportLogSchema>;
export const ExportLog = defineModel("ExportLog", ExportLogSchema);
