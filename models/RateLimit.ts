import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

const RateLimitSchema = new Schema({
  /** SHA-256 of bucket + id + window start. */
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true, default: 0 },
  /** TTL: MongoDB removes the doc after this time. */
  expiresAt: { type: Date, required: true },
});

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RateLimitDoc = InferSchemaType<typeof RateLimitSchema>;
export const RateLimit = defineModel("RateLimit", RateLimitSchema);
