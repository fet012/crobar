// Shirt names we won't print. English profanity plus common Nigerian Pidgin and Yoruba insults.
// Maintained by staff: add lowercase words here. Every name is also approved by staff before
// anything is printed (brief §8), so this list only catches the obvious ones at the door.

/** Blocked if the name contains these anywhere (letters only, spaces/punctuation ignored). */
const CONTAINS = [
  "fuck", "shit", "cunt", "bitch", "whore", "slut", "pussy", "penis", "vagina",
  "nigger", "nigga", "faggot", "retard", "wanker", "bastard", "asshole", "arsehole", "porn",
  // Pidgin / Yoruba
  "ashawo", "werey", "olodo", "oloshi", "olosho", "oloriburuku", "omoale", "agbaya",
  "didirin", "mumu", "ewure",
];

/** Blocked only as a whole word (too short to match inside other names safely). */
const WORDS = ["dick", "cock", "ass", "arse", "fag", "tit", "tits", "cum", "sex", "ode", "were"];

export function isBlockedShirtName(name: string): boolean {
  const lower = name.toLowerCase();
  const compact = lower.replace(/[^a-z]/g, "");
  if (CONTAINS.some((w) => compact.includes(w))) return true;
  const words = lower.split(/[^a-z]+/).filter(Boolean);
  return words.some((w) => WORDS.includes(w));
}
