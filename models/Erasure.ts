import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// Proves a deletion happened and stops staff re-importing that person. Hashes only, no contact details.
const ErasureSchema = new Schema({
  emailHash: { type: String, required: true, match: /^[a-f0-9]{64}$/, index: true },
  phoneHash: { type: String, match: /^[a-f0-9]{64}$/, index: true },
  at: { type: Date, required: true },
  /** "self" (preferences page) or a staff user id. */
  by: { type: String, required: true, maxlength: 40 },
});

export type ErasureDoc = InferSchemaType<typeof ErasureSchema>;
export const Erasure = defineModel("Erasure", ErasureSchema);
