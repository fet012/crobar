import { z } from "zod";
import { Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { PREFERENCES_CONSENT_VERSION } from "./privacy";
import { TEAM_SLUGS } from "./teams.seed";
import { verifyMemberToken } from "./unsubscribe";

export type Preferences = {
  /** Masked: "a***@gmail.com". */
  email: string;
  teamSlug: string;
  matchday: boolean;
  nights: boolean;
};

export const preferencesSchema = z.object({
  matchday: z.boolean(),
  nights: z.boolean(),
  teamSlug: z.enum(TEAM_SLUGS).optional(),
});

export const maskEmail = (email: string) => email.replace(/^(.)[^@]*/, "$1***");

/** What the preferences page shows, or null for a bad link or a deleted member. */
export async function loadPreferences(token: unknown): Promise<Preferences | null> {
  const id = verifyMemberToken(token);
  const m = id && (await Member.findById(id).lean());
  if (!m) return null;
  const team = await Team.findById(m.teamId, { slug: 1 }).lean();
  return {
    email: maskEmail(m.email),
    teamSlug: team?.slug ?? "",
    matchday: !!m.prefs?.matchday && !m.emailOptOut,
    nights: !!m.prefs?.nights && !m.emailOptOut,
  };
}

/** False if the member or the team no longer exists. */
export async function savePreferences(id: string, p: z.output<typeof preferencesSchema>, now = new Date()): Promise<boolean> {
  const m = await Member.findById(id, { prefs: 1, emailOptOut: 1 }).lean();
  if (!m) return false;
  const team = p.teamSlug ? await Team.findOne({ slug: p.teamSlug, active: true }, { _id: 1 }).lean() : null;
  if (p.teamSlug && !team) return false;

  const was = (k: "matchday" | "nights") => !!m.prefs?.[k] && !m.emailOptOut;
  const optsIn = (p.matchday && !was("matchday")) || (p.nights && !was("nights"));
  await Member.updateOne(
    { _id: id },
    {
      $set: {
        "prefs.matchday": p.matchday,
        "prefs.nights": p.nights,
        ...(team ? { teamId: team._id } : {}),
        ...(optsIn
          ? { emailOptOut: false, "consent.marketingAt": now, "consent.marketingVersion": PREFERENCES_CONSENT_VERSION }
          : {}),
      },
      ...(optsIn ? { $unset: { unsubscribedAt: 1 } } : {}),
    },
  );
  return true;
}

/** Stops every marketing email. Prize and account emails still go out. */
export async function unsubscribeAll(id: string, now = new Date()): Promise<void> {
  await Member.updateOne(
    { _id: id },
    { $set: { emailOptOut: true, unsubscribedAt: now, "prefs.matchday": false, "prefs.nights": false } },
  );
}
