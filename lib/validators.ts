import { z } from "zod";

// Ported idea from Indigo's lib/validators.ts: max length, no HTML, no control characters.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const HTML = /[<>]/;
const clean = (s: string) => !CONTROL.test(s) && !HTML.test(s);
const CLEAN_MSG = "Please remove special characters.";

/** Optional free text. Empty string becomes undefined. */
export const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(clean, CLEAN_MSG)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Required free text, 1..max characters after trimming. */
export const requiredText = (max: number, message = "This field is required.") =>
  z.string().trim().min(1, message).max(max).refine(clean, CLEAN_MSG);

export const email = z.string().trim().toLowerCase().max(254).email();

export const objectId = z.string().regex(/^[a-f\d]{24}$/i);

export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

/** "YYYY-MM-DD" */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** "HH:mm", 24-hour */
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

// ---- Shirt (brief §3.3) ----
/** No limit guests will meet (owner's decision): this only stops someone storing a whole page of text. */
export const SHIRT_NAME_MAX = 120;
/** A–Z, space, hyphen, apostrophe and full stop; uppercased; one letter is enough. */
export const SHIRT_NAME_RE = /^[A-Z][A-Z '.-]*$/;
export const shirtName = z
  .string()
  .transform((s) => s.toUpperCase().replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(SHIRT_NAME_MAX).regex(SHIRT_NAME_RE));

export const shirtNumber = z.coerce.number().int().min(0).max(99);
