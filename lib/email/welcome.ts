import type { Types } from "mongoose";
import { Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { logFailure } from "../api";
import { appUrl } from "../appUrl";
import { nextMatch, type MatchInfo } from "../fixtures/next";
import { formatDay, formatKickoff } from "../lagos";
import { ensureCode, shirtOf, type Shirt } from "../memberCode";
import { preferencesPath } from "../unsubscribe";
import { venueConfig } from "../venue.config";
import { button, codeBlock, esc, heading, layout, link, paragraph, shirtBlock } from "./layout";
import { logEmail, reasonOf } from "./log";
import { sendEmail, type SendResult } from "./send";

type Welcome = {
  memberId: unknown;
  firstName: string;
  /** null = joined from home, for match-day alerts only. */
  shirt: Shirt | null;
  code: string | null;
  team: { shortName: string; colors: { primary: string; text: string } };
  matchdayEmails: boolean;
  next: MatchInfo | null;
  inDraw: boolean;
};

export function welcomeEmail(w: Welcome): { subject: string; html: string; text: string } {
  const whatsOn = appUrl() + venueConfig.links.whatsOn;
  const prefs = appUrl() + preferencesPath(w.memberId);
  const team = w.team.shortName;
  const intro = w.shirt ? "Welcome to the Crobar squad. Here’s your shirt." : "Welcome to the Crobar squad.";
  const draw = "You’re in the draw for a free customised jersey with your nickname on it. Good luck!";
  const codeNote = "Keep it safe. We’ll let you know about the jersey.";
  const matchday = `We’ll give you a shout when ${team} play.`;

  const kickoff = w.next && new Date(w.next.kickoffAt);
  const next = w.next && kickoff ? `Next up: ${w.next.home.shortName} v ${w.next.away.shortName}, ${formatDay(kickoff)} at ${formatKickoff(kickoff)} Lagos time.` : "";

  const html = [
    heading(`You’re in, ${w.firstName}.`),
    paragraph(esc(intro)),
    w.shirt ? shirtBlock(w.shirt, w.team.colors) : "",
    w.code ? codeBlock(w.code, codeNote) : "",
    w.inDraw ? paragraph(esc(draw)) : "",
    next ? paragraph(esc(next)) : "",
    paragraph(w.matchdayEmails ? esc(matchday) : `Want match-day emails? ${link(prefs, "Turn them on")}.`),
    button(whatsOn, "See what’s on"),
  ].join("");
  const text = [
    `You’re in, ${w.firstName}.`,
    intro,
    w.shirt ? `${w.shirt.name} ${w.shirt.number} (${team})` : "",
    w.code ? `Your Crobar code: ${w.code}\n${codeNote}` : "",
    w.inDraw ? draw : "",
    next,
    w.matchdayEmails ? matchday : `Want match-day emails? Turn them on: ${prefs}`,
    `See what’s on: ${whatsOn}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    subject: `Welcome to the Crobar squad, ${w.firstName}`,
    ...layout({ memberId: w.memberId, preheader: intro, html, text }),
  };
}

/**
 * Send the one welcome email a member gets. Never throws: joining must not depend on email.
 * `again` = staff asked to resend it (at most once a minute, so a double tap sends one).
 */
export async function sendWelcome(memberId: Types.ObjectId, inDraw: boolean, { again = false } = {}): Promise<SendResult> {
  let result: SendResult = "failed";
  try {
    const m = await Member.findById(memberId).lean();
    const team = m && (await Team.findById(m.teamId).lean());
    if (!m || !team?.colors) {
      await logEmail("FAILED", "welcome", m?.email ?? null, m ? "Their team is missing from the database" : "Member not found");
      return "failed";
    }
    const mail = welcomeEmail({
      memberId,
      firstName: m.firstName,
      shirt: shirtOf(m.shirt),
      code: await ensureCode({ _id: memberId, code: m.code, shirt: m.shirt }).catch((e) => (logFailure("member code", e), null)),
      team: { shortName: team.shortName, colors: team.colors },
      matchdayEmails: !!m.prefs?.matchday && !m.emailOptOut,
      next: await nextMatch({ teamId: m.teamId }).catch((e) => (logFailure("next match", e), null)),
      inDraw,
    });
    result = await sendEmail({ ...mail, to: m.email, kind: "welcome", memberId, dedupeKey: `welcome:${memberId}${again ? `:${Math.floor(Date.now() / 60_000)}` : ""}` });
  } catch (e) {
    logFailure("welcome email", e);
    await logEmail("FAILED", "welcome", null, `Couldn't build the email: ${reasonOf(e)}`);
  }
  if (result !== "skipped") {
    await Member.updateOne({ _id: memberId }, { $set: { welcomeEmail: result } }).catch((e) => logFailure("welcome email", e));
  }
  return result;
}
