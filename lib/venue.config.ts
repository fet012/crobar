// Crobar venue facts. Anything not confirmed by the owner stays null (CROBAR-BRIEF.md, Open question 4).
// UI that depends on a null value is hidden, never filled with a guess.

export type SocialKey = "instagram" | "x" | "tiktok" | "facebook";

export const venueConfig = {
  name: "Crobar",
  tagline: "The 12–12 Sports Bar",
  timeZone: "Africa/Lagos",
  /** The live address search engines should use, no trailing slash. Fixed, so a build never bakes in localhost. */
  url: "https://crobarlagos.com",

  logo: {
    src: "/images/crobar-logo.png",
    // The owner's gold logo on a transparent background.
    width: 362,
    height: 300,
  },

  links: {
    /** Static Apache folder in public_html. Always a plain <a>, never next/link, never a Next.js route. */
    menu: "https://crobarlagos.com/menu",
    whatsOn: "/whats-on",
    /** Reviews are left on Crobar's Google page, never collected here. */
    review: "https://g.page/r/CepyNVrlSqOqEAE/review",
    join: "/join",
    privacy: "/privacy",
    /** e.g. "https://wa.me/234…" — Unconfirmed */
    whatsapp: null as string | null,
  },

  /**
   * football-data.org competitions we follow, with the names guests see. Only matches with a team on
   * our list are kept, plus every match in `bigMatches.competitions`. ELC is here because West Ham are in the Championship in 2026/27.
   */
  competitions: { PL: "Premier League", PD: "La Liga", CL: "Champions League", ELC: "Championship" } as Record<string, string>,

  /** Matches shown as posters: any with one of these teams (slugs), and every match in these competitions. */
  bigMatches: {
    teams: ["arsenal", "chelsea", "liverpool", "manchester-city", "manchester-united", "tottenham", "real-madrid", "barcelona"] as string[],
    competitions: ["CL"] as string[],
    /** Always shown first: the biggest fan bases (owner, 29 Dec 2026). */
    first: ["real-madrid", "barcelona"] as string[],
  },

  /** Social handles — Unconfirmed. Icons stay hidden until set. */
  socials: {
    instagram: null,
    x: null,
    tiktok: null,
    facebook: null,
  } as Record<SocialKey, string | null>,

  /** Unconfirmed. Needed before visits are counted against opening hours. */
  openingHours: null as null | { open: string; close: string },
  /** Unconfirmed. Required in every marketing email footer. */
  legalEntity: null as string | null,
  postalAddress: null as string | null,
  contactEmail: null as string | null,
} as const;
