import type { Types } from "mongoose";
import { Member } from "@/models/Member";
import { isDuplicateKey } from "./db";

// Each member's own code: nickname and shirt number, "ADE-9". If someone has it already: "ADE-9-2".
// It never changes, even if the shirt does. It's easy to guess, so it finds a member but never proves who they are.

export type Shirt = { name: string; number: number };
type StoredShirt = { name?: string | null; number?: number | null };

/** The shirt, or null for a member who joined from home and has none yet. */
export const shirtOf = (s: StoredShirt | null | undefined): Shirt | null => (s?.name && s.number != null ? { name: s.name, number: s.number } : null);

/** Tries before giving up when many people want the same code at the same moment. */
export const CODE_TRIES = 20;

const baseOf = ({ name, number }: Shirt) => `${name.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 12) || "FAN"}-${number}`;

/** The first free code for this shirt. The unique index has the last word: retry on a duplicate. */
export async function freeCode(shirt: Shirt): Promise<string> {
  const base = baseOf(shirt);
  const taken = await Member.find({ code: new RegExp(`^${base}(-\\d+)?$`) }, { code: 1 }).lean();
  if (!taken.length) return base;
  return `${base}-${Math.max(...taken.map((m) => Number(m.code!.slice(base.length + 1)) || 1)) + 1}`;
}

/** This member's code, giving one to a member who joined before codes existed. */
export async function ensureCode(m: { _id: Types.ObjectId; code?: string | null; shirt?: StoredShirt | null }): Promise<string | null> {
  const shirt = shirtOf(m.shirt);
  if (m.code || !shirt) return m.code ?? null;
  for (let i = 1; ; i++) {
    try {
      await Member.updateOne({ _id: m._id, code: { $exists: false } }, { $set: { code: await freeCode(shirt) } });
      return (await Member.findById(m._id, { code: 1 }).lean())?.code ?? null;
    } catch (e) {
      if (!isDuplicateKey(e) || i >= CODE_TRIES) throw e;
    }
  }
}
