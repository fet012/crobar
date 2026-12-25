import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

const DrawSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    opensAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ["draft", "open", "closed", "drawn"], default: "draft" },
    rulesVersion: { type: String, required: true },
    /** LSLGA permit reference. Required before the draw can be switched on (brief §11). */
    permitRef: { type: String, trim: true, maxlength: 80 },
    winnersCount: { type: Number, default: 1, min: 1 },
  },
  { timestamps: true },
);

DrawSchema.index({ status: 1, endsAt: -1 });

export type DrawDoc = InferSchemaType<typeof DrawSchema>;
export const Draw = defineModel("Draw", DrawSchema);
