import { appUrl } from "../appUrl";
import type { MatchInfo } from "../fixtures/next";
import { formatKickoff, lagosDate } from "../lagos";
import { venueConfig } from "../venue.config";
import { BODY, button, DISPLAY, esc, heading, layout, link, paragraph } from "./layout";

const time = (m: MatchInfo) => formatKickoff(new Date(m.kickoffAt));
const title = (m: MatchInfo) => `${m.home.shortName} v ${m.away.shortName}`;

/** The scoreboard: both names, kick-off in gold, competition below. */
const scoreboard = (m: MatchInfo) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#071C14" style="margin:0 0 16px"><tr><td style="padding:16px 20px;border-left:4px solid ${esc(m.home.color ?? "#AEBFB2")};border-right:4px solid ${esc(m.away.color ?? "#AEBFB2")}"><div style="font-family:${DISPLAY};font-size:28px;line-height:1.15;font-weight:800;color:#F4EBD6">${esc(title(m))}</div><div style="margin-top:6px;font-family:${DISPLAY};font-size:28px;line-height:1.15;font-weight:800;color:#D9A441">${esc(time(m))}</div><div style="margin-top:6px;font-family:${BODY};font-size:14px;line-height:1.4;color:#AEBFB2">${esc(m.competition)}, Lagos time</div></td></tr></table>`;

/** `matches`: this fan's team's matches that day, earliest first. Nearly always one. */
export function matchdayEmail(o: { memberId: unknown; firstName: string; /** The fan's team, "Arsenal". */ team?: string; matches: MatchInfo[]; now: Date }): { subject: string; html: string; text: string } {
  const [first] = o.matches;
  const day = lagosDate(new Date(first.kickoffAt)) === lagosDate(o.now) ? "today" : "tomorrow";
  const hello = day === "today" ? `It’s match day, ${o.firstName}.` : `Match day tomorrow, ${o.firstName}.`;
  const mine = o.team ? `${o.team} play ${day} at ${time(first)}. ` : "";
  const screen = `${mine}It’s on the big screen at Crobar. Come and watch it with us: we’ll be expecting you.`;
  const { links } = venueConfig;
  const menu = links.menu;
  const group = links.whatsapp;
  return {
    subject: `${title(first)} ${day}, ${time(first)} kick-off`,
    ...layout({
      memberId: o.memberId,
      preheader: `Kick-off ${time(first)} Lagos time, on the big screen at Crobar.`,
      html: [
        heading(hello),
        ...o.matches.map(scoreboard),
        paragraph(esc(screen)),
        button(menu, "See the menu"),
        group ? paragraph(`Bringing friends? ${link(group, "Message us")}.`) : "",
      ].join(""),
      text: [
        hello,
        ...o.matches.map((m) => `${title(m)}, ${time(m)} Lagos time (${m.competition})`),
        screen,
        `See the menu: ${menu}`,
        group ? `Bringing friends? Message us: ${group}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
    }),
  };
}
