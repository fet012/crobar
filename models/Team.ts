import { Schema, type InferSchemaType } from "mongoose";
import { defineModel, HEX } from "./_shared";

export const JERSEY_PATTERNS = ["solid", "stripes", "hoops", "halves", "sash", "sleeves"] as const;
/** The only two leagues Crobar stores (owner's decision). */
export const LEAGUES = ["epl", "laliga"] as const;

const TeamSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9-]{2,40}$/ },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    shortName: { type: String, required: true, trim: true, maxlength: 24 },
    /** 3-letter scoreboard code ("ARS"), also shown in the team's colour badge. */
    code: { type: String, required: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
    league: { type: String, enum: LEAGUES, required: true },
    colors: {
      primary: { type: String, required: true, match: HEX },
      secondary: { type: String, required: true, match: HEX },
      text: { type: String, required: true, match: HEX },
      pattern: { type: String, enum: JERSEY_PATTERNS, default: "solid" },
      /** Striped shirts need a solid panel behind the name and number, as real kits do. */
      numberPanel: { type: Boolean, default: false },
    },
    externalIds: {
      /** football-data.org team id. Linked in admin ("Match teams to feed"), never hand-typed. */
      footballData: { type: Number },
    },
    /** For manual fixtures and dedupe ("Man Utd", "Manchester United FC"). */
    aliases: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    sort: { type: Number, default: 100 },
  },
  { timestamps: true },
);

TeamSchema.index(
  { "externalIds.footballData": 1 },
  { unique: true, partialFilterExpression: { "externalIds.footballData": { $type: "number" } } },
);
TeamSchema.index({ active: 1, sort: 1 });
TeamSchema.index({ league: 1, sort: 1 });
TeamSchema.index({ aliases: 1 });

export type TeamDoc = InferSchemaType<typeof TeamSchema>;
export const Team = defineModel("Team", TeamSchema);
