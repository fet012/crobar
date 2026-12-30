import { MAX_DEVICES, Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { logFailure } from "./api";
import { isDuplicateKey } from "./db";
import { currentDraw, enterDraw } from "./draw";
import { sendWelcome } from "./email/welcome";
import { nextMatch } from "./fixtures/next";
import { firstNameOf, type JoinData, type JoinResponse } from "./join";
import { isWithinOpeningHours } from "./lagos";
import { CODE_TRIES, ensureCode, freeCode, shirtOf } from "./memberCode";
import { toE164 } from "./phone";
import { MARKETING_CONSENT_VERSION, PRIVACY_POLICY_VERSION } from "./privacy";
import { isDeviceTokenShape, newDeviceToken, sha256 } from "./tokens";
import { preferencesPath } from "./unsubscribe";
import { venueConfig } from "./venue.config";
import { recordVisit } from "./visits";

/** The chosen team was switched off in admin after the form loaded. */
export class TeamUnavailableError extends Error {}

/** The email belongs to a member, but the phone number isn't theirs and neither is this device. */
export class NotThisMemberError extends Error {}

/**
 * At Crobar (from the QR code): the jersey, a code, a visit and the draw. From home: match-day alerts only.
 * Create the member, or sign an existing one in on this device (same email and phone number).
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

  const phone = toE164(data.phone, data.phoneCountry)!; // joinSchema already checked it
  const firstName = firstNameOf(data.fullName).slice(0, 60);
  const shirt = data.from === "qr" ? shirtOf({ name: data.shirtName, number: data.shirtNumber }) : null;
  const freshToken = newDeviceToken();
  const freshDevice = { hash: sha256(freshToken), addedAt: now, lastSeenAt: now };

  let member = await Member.findOne({ email: data.email });
  let returning = !!member;
  let deviceToken = freshToken;

  for (let i = 1; !member; i++) {
    try {
      member = await Member.create({
        fullName: data.fullName,
        firstName,
        email: data.email,
        phone,
        phoneCountry: data.phoneCountry,
        teamId: team._id,
        ...(shirt ? { shirt: { ...shirt, status: "pending" }, code: await freeCode(shirt) } : {}),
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
      if (member) returning = true;
      else if (i >= CODE_TRIES) throw e; // otherwise someone else just took that code: try the next one
    }
  }

  // Knowing an email isn't enough. Checked before anything is changed, logged or sent.
  if (returning && member.phone !== phone) {
    const theirDevice = isDeviceTokenShape(sentToken) && member.deviceTokens.some((d) => d.hash === sha256(sentToken));
    if (!theirDevice) throw new NotThisMemberError();
  }

  // Before the shirt changes: whoever is typing may not be this member.
  let code = await ensureCode(member);
  /** They joined from home before, and are now at Crobar choosing their first shirt. */
  let firstShirt = false;

  if (returning) {
    const { _id } = member;
    const old = shirtOf(member.shirt);
    firstShirt = !!shirt && !old;
    // Contact details are never changed here: anyone could type someone else's email.
    const shirtChanged = !!shirt && (old?.name !== shirt.name || old?.number !== shirt.number);
    // Someone who unsubscribed can only come back through a link sent to their own inbox.
    const optIn = data.marketing && !member.emailOptOut && !member.prefs?.matchday;
    await Member.updateOne(
      { _id },
      {
        $set: {
          teamId: team._id,
          ...(shirtChanged
            ? { "shirt.name": shirt.name, "shirt.number": shirt.number, "shirt.status": "pending" }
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
      code = null; // it holds the stored nickname, and anyone could have typed this email
      // Keep the most recently used devices.
      await Member.updateOne(
        { _id },
        { $push: { deviceTokens: { $each: [freshDevice], $sort: { lastSeenAt: 1 }, $slice: -MAX_DEVICES } } },
      );
    }
    if (optIn) member.set("prefs.matchday", true);
    // Made from what was typed just now, so showing it reveals nothing stored.
    if (firstShirt) code = await ensureCode({ _id, shirt });
  }

  if (data.from === "qr" && isWithinOpeningHours(venueConfig.openingHours, now)) {
    await recordVisit(member._id, now, "join");
  }

  if (data.from === "home") code = null;

  const draw = data.from === "qr" ? await currentDraw(now) : null;
  const entered = draw ? await enterDraw(draw._id, member._id, member.phone) : false;

  const matchdayEmails = !!member.prefs?.matchday && !member.emailOptOut;
  // A first shirt gets the email again, now with their shirt and code.
  const welcome = member.welcomeEmail === "sent" && !firstShirt ? "skipped" : await sendWelcome(member._id, entered, { again: firstShirt });

  // A nice extra: a failure here must not undo the sign-up.
  const next = await nextMatch({ teamId: team._id }, now).catch((e) => (logFailure("next match", e), null));

  return {
    deviceToken,
    returning,
    code,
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
