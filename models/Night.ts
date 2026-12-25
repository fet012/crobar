import { Schema, type InferSchemaType } from "mongoose";
import { defineModel, LAGOS_DATE } from "./_shared";

// Quiet-day "Nights" managed by staff (replaces Indigo's static events.json).
// Exactly one of `date` (one-off) or `weekday` (weekly) is set.
const NightSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 200, default: "" },
    /** One-off, Lagos "YYYY-MM-DD". */
    date: { type: String, match: LAGOS_DATE },
    /** Weekly: 0 = Sunday … 6 = Saturday. */
    weekday: { type: Number, min: 0, max: 6 },
    /** Lagos "HH:mm". */
    startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    /** Address of the photo below; its ?v= changes with the photo, so browsers can keep it for good. */
    image: { type: String, maxlength: 300 },
    /** Square JPEG. Kept here, not in public/: files there are lost when the app is uploaded again. */
    photo: { type: Buffer, select: false },
    active: { type: Boolean, default: true },
    quietDayOnly: { type: Boolean, default: false },
  },
  { timestamps: true },
);

NightSchema.pre("validate", function (next) {
  const hasDate = typeof this.date === "string" && this.date.length > 0;
  const hasWeekday = typeof this.weekday === "number";
  if (hasDate === hasWeekday) this.invalidate("date", "Set either a date or a weekday, not both.");
  next();
});

NightSchema.index({ active: 1, date: 1 });
NightSchema.index({ active: 1, weekday: 1 });

export type NightDoc = InferSchemaType<typeof NightSchema>;
export const Night = defineModel("Night", NightSchema);
