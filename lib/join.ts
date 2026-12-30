import { z } from "zod";
import { isBlockedShirtName } from "./jersey/blocklist";
import { toE164 } from "./phone";
import { TEAM_SLUGS } from "./teams.seed";
import { requiredText, SHIRT_NAME_MAX, SHIRT_NAME_RE } from "./validators";
import type { MatchInfo } from "./fixtures/next";
import type { WifiDetails } from "./wifi";

// The join form's rules, shared by the form (instant feedback) and POST /api/join (phase 3).
// Error copy from brief §4.3.

/** Anything a shirt can't carry: digits, symbols, emoji. */
export const NOT_SHIRT_LEGAL = /[^A-Za-z '.-]/;

/** Uppercase and keep only shirt-legal characters, as the guest types. */
export function cleanShirtName(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z '.-]/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[ '.-]+/, "")
    .slice(0, SHIRT_NAME_MAX);
}

/** First word of a full name, for greetings and the shirt pre-fill. */
export function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? "";
}

export const joinSchema = z
  .object({
    from: z.enum(["qr", "home"]).default("home"),
    fullName: requiredText(120, "What should we call you?").refine((s) => s.length >= 2, "What should we call you?"),
    email: z.string().trim().toLowerCase().max(254).email("Check your email address, e.g. name@example.com."),
    phoneCountry: z.string().length(2),
    phone: z.string().trim().max(32),
    teamSlug: z.enum(TEAM_SLUGS, { errorMap: () => ({ message: "Pick your team." }) }),
    shirtName: z
      .string()
      .transform((s) => s.toUpperCase().replace(/\s+/g, " ").trim())
      .pipe(
        z
          .string()
          .min(1, "Put a nickname on your shirt.")
          .max(SHIRT_NAME_MAX, "That nickname is too long.")
          .regex(SHIRT_NAME_RE, "Letters only, please (spaces, - ' and . are fine).")
          .refine((s) => !isBlockedShirtName(s), "Let’s keep it friendly. Try another name."),
      )
      .optional(),
    shirtNumber: z
      .string()
      .trim()
      .regex(/^\d{1,2}$/, "Pick a number from 0 to 99.")
      .transform(Number)
      .optional(),
    age18: z.literal(true, { errorMap: () => ({ message: "You need to be 18 or older to join." }) }),
    /** "Tell me when my team plays" box = consent to match-day emails. Optional at Crobar; it's the whole point of joining from home. */
    marketing: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.from === "qr") {
      if (v.shirtName === undefined) ctx.addIssue({ code: "custom", path: ["shirtName"], message: "Put a nickname on your shirt." });
      if (v.shirtNumber === undefined) ctx.addIssue({ code: "custom", path: ["shirtNumber"], message: "Pick a number from 0 to 99." });
    } else if (!v.marketing) {
      ctx.addIssue({ code: "custom", path: ["marketing"], message: "Tick this so we can email you when your team plays." });
    }
    if (!toE164(v.phone, v.phoneCountry)) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "That number doesn’t look right. Try 0803 123 4567." });
    }
  });

export type JoinInput = z.input<typeof joinSchema>;
export type JoinData = z.output<typeof joinSchema>;
export type JoinField = Exclude<keyof JoinInput, "from">;

/** First error message per field. */
export function fieldErrors(error: z.ZodError): Partial<Record<JoinField, string>> {
  const out: Partial<Record<JoinField, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as JoinField | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** What POST /api/join returns on success. */
export type JoinResponse = {
  /** Kept in localStorage; the server stores only its hash. */
  deviceToken: string;
  /** This email had already joined: signed in on this device, shirt and team updated. */
  returning: boolean;
  /** Their own code, "ADE-9". null when joining from home, and for a known email on a new device: whoever typed it could be anyone. */
  code: string | null;
  firstName: string;
  matchdayEmails: boolean;
  /** Set only when this member really has an entry in the open draw. */
  draw: { endsAt: string } | null;
  /** null = nothing new to say (already welcomed). */
  welcomeEmail: "sent" | "failed" | null;
  /** Signed link to turn match-day emails on. Only for a brand-new member who didn't tick the box. */
  preferencesPath: string | null;
  /** Their team's next match, if it's within the next two weeks. */
  nextMatch: MatchInfo | null;
  wifi: WifiDetails | null;
};
/** `error` is ready to show; `fields` holds messages per form field. */
export type JoinErrorResponse = { error?: string; fields?: Partial<Record<JoinField, string>> };

/** Says nothing about which detail didn't match, or whose it is. */
export const JOIN_MISMATCH = "We couldn’t sign you up with those details. Joined before? Use the same email and phone number, or ask our staff.";
export const JOIN_SERVER_ERROR = "Something went wrong on our side. Tap Join again.";
