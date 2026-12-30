import { Schema, type InferSchemaType } from "mongoose";
import { lagosDate } from "@/lib/lagos";
import { defineModel, LAGOS_DATE } from "./_shared";

export const FIXTURE_STATUSES = ["scheduled", "postponed", "cancelled", "suspended", "finished"] as const;

const FixtureSchema = new Schema(
  {
    source: { type: String, enum: ["feed", "manual"], required: true },
    /** "fd:123456" for football-data.org. */
    externalId: { type: String },
    competition: {
      code: { type: String, maxlength: 12 },
      name: { type: String, required: true, maxlength: 80 },
    },
    /** From the feed: matchweek 18, or a knockout stage. Empty for matches added by hand. */
    round: {
      stage: { type: String, maxlength: 40 },
      matchday: { type: Number },
    },
    /** null when the team isn't in our list. */
    homeTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    awayTeamId: { type: Schema.Types.ObjectId, ref: "Team", default: null },
    homeName: { type: String, required: true, maxlength: 80 },
    awayName: { type: String, required: true, maxlength: 80 },
    /** The feed's 3-letter codes, used for clubs that aren't in our list. */
    homeCode: { type: String, maxlength: 3 },
    awayCode: { type: String, maxlength: 3 },
    /** UTC instant. */
    kickoffAt: { type: Date, required: true },
    /** The feed has a date but no kick-off time yet: never show or email kickoffAt's time. */
    timeTbc: { type: Boolean, default: false },
    /** Derived from kickoffAt on every save. */
    lagosDate: { type: String, match: LAGOS_DATE },
    status: { type: String, enum: FIXTURE_STATUSES, default: "scheduled" },
    /** Staff mark "On the big screen". */
    showing: { type: Boolean, default: false },
    /** A feed fixture hidden because a manual one replaces it. */
    suppressed: { type: Boolean, default: false },
    kickoffHistory: {
      type: [new Schema({ from: Date, to: Date, at: Date }, { _id: false })],
      default: [],
    },
    lastSyncedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: "StaffUser" },
  },
  { timestamps: true },
);

FixtureSchema.pre("validate", function (next) {
  if (this.kickoffAt) this.lagosDate = lagosDate(this.kickoffAt);
  next();
});

FixtureSchema.index(
  { externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: "string" } } },
);
FixtureSchema.index({ kickoffAt: 1 });
FixtureSchema.index({ lagosDate: 1 });
FixtureSchema.index({ homeTeamId: 1, kickoffAt: 1 });
FixtureSchema.index({ awayTeamId: 1, kickoffAt: 1 });
FixtureSchema.index({ status: 1, suppressed: 1, kickoffAt: 1 });

export type FixtureDoc = InferSchemaType<typeof FixtureSchema>;
export const Fixture = defineModel("Fixture", FixtureSchema);
