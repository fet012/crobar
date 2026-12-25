import { Schema, type InferSchemaType } from "mongoose";
import { defineModel, LAGOS_DATE } from "./_shared";

// Lean visit: references the member only. Contact details are never copied (Indigo lesson 6).
const VisitSchema = new Schema(
  {
    memberId: { type: Schema.Types.ObjectId, ref: "Member", required: true },
    at: { type: Date, required: true },
    /** Lagos calendar day, "YYYY-MM-DD". */
    lagosDate: { type: String, required: true, match: LAGOS_DATE },
    method: { type: String, enum: ["join", "token", "staff"], required: true },
    /** Fixtures being screened at that time (for match-day pull). */
    fixtureIds: { type: [Schema.Types.ObjectId], ref: "Fixture", default: [] },
    /** For method "staff": who logged it. */
    loggedBy: { type: Schema.Types.ObjectId, ref: "StaffUser" },
  },
  { timestamps: false },
);

// One visit per member per Lagos day, enforced by the database (Indigo lesson 7).
VisitSchema.index({ memberId: 1, lagosDate: 1 }, { unique: true });
VisitSchema.index({ lagosDate: 1 });
VisitSchema.index({ at: -1 });

export type VisitDoc = InferSchemaType<typeof VisitSchema>;
export const Visit = defineModel("Visit", VisitSchema);
