import { appUrl } from "../appUrl";
import { preferencesPath } from "../unsubscribe";
import { venueConfig } from "../venue.config";

// Email HTML: tables and inline styles only, because email apps strip <style> (brief §9).
// No Impact in this stack (the brief lists it): it has no bold, so Windows fakes one and the headline smears.
export const DISPLAY = "'Big Shoulders Display','Arial Narrow',sans-serif";
export const BODY = "'Century Gothic','Trebuchet MS',sans-serif";

export function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export const heading = (text: string) =>
  `<h1 style="margin:0 0 16px;font-family:${DISPLAY};font-size:40px;line-height:1.05;font-weight:800;color:#F4EBD6">${esc(text)}</h1>`;

/** `html` must already be escaped. */
export const paragraph = (html: string) =>
  `<p style="margin:0 0 16px;font-family:${BODY};font-size:16px;line-height:1.55;color:#F4EBD6">${html}</p>`;

export const link = (href: string, label: string) =>
  `<a href="${esc(href)}" style="color:#D9A441;text-decoration:underline">${esc(label)}</a>`;

export const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td bgcolor="#D9A441" style="border-radius:28px"><a href="${esc(href)}" style="display:inline-block;padding:16px 32px;font-family:${BODY};font-size:17px;font-weight:bold;color:#0B2A1E;text-decoration:none">${esc(label)}</a></td></tr></table>`;

/** The shirt as a coloured table cell, because Gmail blocks SVG. */
export const shirtBlock = (shirt: { name: string; number: number }, colors: { primary: string; text: string }) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td align="center" bgcolor="${esc(colors.primary)}" style="width:200px;padding:24px 16px;border-radius:4px;border:1px solid #2D5641;font-family:Rockwell,Georgia,serif;font-weight:bold;color:${esc(colors.text)}"><div style="font-size:22px;line-height:1.2;letter-spacing:1px">${esc(shirt.name)}</div><div style="font-size:56px;line-height:1.1">${shirt.number}</div></td></tr></table>`;

/** The member's own code, in a small bordered card. */
export const codeBlock = (code: string, note: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 24px"><tr><td bgcolor="#11382A" style="padding:16px 20px;border-radius:4px;border:1px solid #2D5641;font-family:${BODY};font-size:16px;line-height:1.5;color:#F4EBD6">Your Crobar code<div style="font-family:${DISPLAY};font-size:32px;line-height:1.3;font-weight:800;color:#D9A441">${esc(code)}</div>${esc(note)}</td></tr></table>`;

/** Wraps the content with the logo and the footer every email needs. Returns matching HTML and plain text. */
export function layout(o: { /** null = no preferences links (the member is being deleted). */ memberId: unknown; preheader: string; html: string; text: string }): { html: string; text: string } {
  const prefs = o.memberId ? appUrl() + preferencesPath(o.memberId) : null;
  const { legalEntity, postalAddress, name, tagline, logo } = venueConfig;
  const who = [legalEntity ?? `${name}, ${tagline}`, postalAddress ?? "Lagos"].join(", ");
  const why = "You’re getting this because you joined the Crobar squad.";
  const links = prefs ? `<br>${link(prefs, "Change team or emails")} &nbsp; ${link(prefs, "Unsubscribe")}` : "";
  const height = 120;
  const width = Math.round((height * logo.width) / logo.height);

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark light"><title>Crobar</title></head><body style="margin:0;padding:0;background:#0B2A1E"><div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#0B2A1E"><tr><td align="center" style="padding:32px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px"><tr><td style="padding-bottom:32px"><img src="${esc(appUrl() + logo.src)}" width="${width}" height="${height}" alt="Crobar" style="display:block;border:0;font-family:${BODY};color:#F4EBD6"></td></tr><tr><td align="left">${o.html}</td></tr><tr><td style="padding-top:24px;border-top:1px solid #2D5641;font-family:${BODY};font-size:13px;line-height:1.6;color:#AEBFB2">${esc(who)}<br>${esc(why)}${links}</td></tr></table></td></tr></table></body></html>`;
  const text = `${o.text}\n\n--\n${who}\n${why}\n${prefs ? `Change team, change emails or unsubscribe: ${prefs}\n` : ""}`;
  return { html, text };
}
