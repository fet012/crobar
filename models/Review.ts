import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

const rating = { type: Number, min: 1, max: 5 };

const ReviewSchema = new Schema(
  {
    overall: { ...rating, required: true },
    foodDrinks: rating,
    screens: rating,
    service: rating,
    vibe: rating,
    message: { type: String, trim: true, maxlength: 1000 },
    /** Optional phone or email, only if they want a reply. */
    contact: { type: String, trim: true, maxlength: 254 },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

ReviewSchema.index({ createdAt: -1 });
ReviewSchema.index({ overall: 1, createdAt: -1 });

export type ReviewDoc = InferSchemaType<typeof ReviewSchema>;
export const Review = defineModel("Review", ReviewSchema);
