import { Schema, type InferSchemaType } from "mongoose";
import { defineModel } from "./_shared";

// No roles: every signed-in staff member has full access (owner's decision, 25 Dec 2026).
const StaffUserSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, trim: true, maxlength: 80 },
    /** bcrypt */
    passwordHash: { type: String, required: true, select: false },
    /** false = removed. Kept so export and visit logs still say who did what. */
    active: { type: Boolean, default: true },
    /** Raised by a new password or a removal: sessions with an older number stop working. */
    sessionVersion: { type: Number, default: 1 },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

export type StaffUserDoc = InferSchemaType<typeof StaffUserSchema>;
export const StaffUser = defineModel("StaffUser", StaffUserSchema);
