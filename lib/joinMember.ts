import { MAX_DEVICES, Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { logFailure } from "./api";
import { isDuplicateKey } from "./db";
import { currentDraw, enterDraw } from "./draw";
import { sendWelcome } from "./email/welcome";
import { nextMatch } from "./fixtures/next";
import { firstNameOf, type JoinData, type JoinResponse } from "./join";
import { isWithinOpeningHours } from "./lagos";
import { toE164 } from "./phone";
import { MARKETING_CONSENT_VERSION, PRIVACY_POLICY_VERSION } from "./privacy";
import { isDeviceTokenShape, newDeviceToken, sha256 } from "./tokens";
import { preferencesPath } from "./unsubscribe";
import { venueConfig } from "./venue.config";
import { recordVisit } from "./visits";

/** The chosen team was switched off in admin after the form loaded. */
export class TeamUnavailableError extends Error {}

/**
 * Create the member, or sign an existing one in on this device (same email).
 * Safe to run twice at once: unique indexes decide, never "check then insert".
 * Caller must have called dbConnect().
 */
export async function joinMember(
  data: JoinData,
  { now = new Date(), deviceToken: sentToken }: { now?: Date; deviceToken?: unknown } = {},
): Promise<Omit<JoinResponse, "wifi">> {
  const team = await Team.findOne({ slug: data.teamSlug }).lean();
  if (!team) throw new Error("Team missing from the database: run npm run seed:teams");
  if (!team.active) throw new TeamUnavailableError();

  const firstName = firstNameOf(data.fullName).slice(0, 60);
  const freshToken = newDeviceToken();
  const freshDevice = { hash: sha256(freshToken), addedAt: now, lastSeenAt: now };

  let member = await Member.findOne({ email: data.email });
  let returning = !!member;
  let deviceToken = freshToken;

  if (!member) {
    try {
      member = await Member.create({
        fullName: data.fullName,
        firstName,
        email: data.email,
        phone: toE164(data.phone, data.phoneCountry)!, // joinSchema already checked it
        phoneCountry: data.phoneCountry,
        teamId: team._id,
        shirt: { name: data.shirtName, number: data.shirtNumber },
        consent: {
          privacyAt: now,
          privacyVersion: PRIVACY_POLICY_VERSION,
          age18At: now,
          ...(data.marketing ? { marketingAt: now, marketingVersion: MARKETING_CONSENT_VERSION } : {}),
        },
        prefs: { matchday: data.marketing, nights: false },
        deviceTokens: [freshDevice],
        source: data.from,
      });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      member = await Member.findOne({ email: data.email }); // a simultaneous tap won the race
      if (!member) throw e;
      returning = true;
    }
  }

  if (returning) {
    const { _id, shirt } = member;
    // Contact details are never changed here: anyone could type someone else's email.
    const shirtChanged = shirt?.name !== data.shirtName || shirt?.number !== data.shirtNumber;
    // Someone who unsubscribed can only come back through a link sent to their own inbox.
    const optIn = data.marketing && !member.emailOptOut && !member.prefs?.matchday;
    await Member.updateOne(
      { _id },
      {
        $set: {
          teamId: team._id,
          ...(shirtChanged
            ? { "shirt.name": data.shirtName, "shirt.number": data.shirtNumber, "shirt.status": "pending" }
            : {}),
          ...(optIn
            ? {
                "prefs.matchday": true,
                "consent.marketingAt": now,
                "consent.marketingVersion": MARKETING_CONSENT_VERSION,
              }
            : {}),
        },
        ...(shirtChanged ? { $unset: { "shirt.reviewedBy": 1, "shirt.reviewedAt": 1, "shirt.rejectReason": 1 } } : {}),
      },
      { runValidators: true },
    );

    const known =
      isDeviceTokenShape(sentToken) &&
      (await Member.updateOne(
        { _id, "deviceTokens.hash": sha256(sentToken) },
        { $set: { "deviceTokens.$.lastSeenAt": now } },
      ));
    if (known && known.matchedCount) {
      deviceToken = sentToken as string;
    } else {
      // Keep the most recently used devices.
      await Member.updateOne(
        { _id },
        { $push: { deviceTokens: { $each: [freshDevice], $sort: { lastSeenAt: 1 }, $slice: -MAX_DEVICES } } },
      );
    }
    if (optIn) member.set("prefs.matchday", true);
  }

  if (data.from === "qr" && isWithinOpeningHours(venueConfig.openingHours, now)) {
    await recordVisit(member._id, now, "join");
  }

  const draw = await currentDraw(now);
  const entered = draw ? await enterDraw(draw._id, member._id, member.phone) : false;

  const matchdayEmails = !!member.prefs?.matchday && !member.emailOptOut;
  const welcome = member.welcomeEmail === "sent" ? "skipped" : await sendWelcome(member._id, entered);

  // A nice extra: a failure here must not undo the sign-up.
  const next = await nextMatch({ teamId: team._id }, now).catch((e) => (logFailure("next match", e), null));

  return {
    deviceToken,
    returning,
    firstName, // as typed just now, so a stored name is never revealed to whoever types the email
    matchdayEmails,
    draw: draw && entered ? { endsAt: draw.endsAt.toISOString() } : null,
    welcomeEmail: welcome === "skipped" ? null : welcome,
    nextMatch: next,
    // Never for a returning email: whoever typed it could be anyone, and the link opens that member's settings.
    preferencesPath: returning || matchdayEmails ? null : safePreferencesPath(member._id),
  };
}

/** null if the signing secret is missing: joining must still work. */
function safePreferencesPath(memberId: unknown): string | null {
  try {
    return preferencesPath(memberId);
  } catch (e) {
    logFailure("preferences link", e);
    return null;
  }
}
