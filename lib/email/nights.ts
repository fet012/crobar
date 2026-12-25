import { appUrl } from "../appUrl";
import { nightWhen, type NightInfo } from "../nights";
import { venueConfig } from "../venue.config";
import { BODY, button, DISPLAY, esc, heading, layout, paragraph } from "./layout";

/** One Night: its date in a snooker ball, then the title, time and description. */
const row = (n: NightInfo, today: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td width="60" valign="top"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="44" height="44" align="center" valign="middle" bgcolor="#F4EBD6" style="border-radius:22px;font-family:${DISPLAY};font-size:22px;line-height:44px;font-weight:800;color:#0B2A1E">${Number(n.dates[0].slice(-2))}</td></tr></table></td><td valign="top"><div style="font-family:${DISPLAY};font-size:28px;line-height:1.15;font-weight:800;color:#F4EBD6">${esc(n.title)}</div><div style="margin-top:4px;font-family:${BODY};font-size:16px;line-height:1.5;color:#D9A441">${esc(nightWhen(n, n.dates[0], today))}</div>${n.description ? `<div style="margin-top:4px;font-family:${BODY};font-size:16px;line-height:1.5;color:#F4EBD6">${esc(n.description)}</div>` : ""}</td></tr></table>`;

/** `nights`: the ones picked for this member, earliest first. `today`: the Lagos date it's sent. */
export function nightsEmail(o: { memberId: unknown; firstName: string; nights: NightInfo[]; today: string }): { subject: string; html: string; text: string } {
  const whatsOn = appUrl() + venueConfig.links.whatsOn;
  const hello = `Here’s what’s coming up, ${o.firstName}.`;
  const line = (n: NightInfo) => `${n.title}, ${nightWhen(n, n.dates[0], o.today)}`;
  return {
    subject: "This week at Crobar",
    ...layout({
      memberId: o.memberId,
      preheader: `${o.nights.map(line).join(". ")}.`,
      html: [heading("This week at Crobar"), paragraph(esc(hello)), ...o.nights.map((n) => row(n, o.today)), button(whatsOn, "See what’s on")].join(""),
      text: ["This week at Crobar", hello, ...o.nights.map((n) => [line(n), n.description].filter(Boolean).join("\n")), `See what’s on: ${whatsOn}`].join("\n\n"),
    }),
  };
}
