// Crobar venue facts. Anything not confirmed by the owner stays null (CROBAR-BRIEF.md, Open question 4).
// UI that depends on a null value is hidden, never filled with a guess.

export type SocialKey = "instagram" | "x" | "tiktok" | "facebook";

export const venueConfig = {
  name: "Crobar",
  tagline: "The 12–12 Sports Bar",
  timeZone: "Africa/Lagos",

  logo: {
    src: "/brand/crobar-logo.png",
    // Cropped from the owner's logo PDF: white artwork on a transparent background.
    width: 726,
    height: 555,
  },

  links: {
    /** Static Apache folder in public_html. Always a plain <a>, never next/link, never a Next.js route. */
    menu: "https://crobarlagos.com/menu",
    whatsOn: "/whats-on",
    review: "/review",
    join: "/join",
    privacy: "/privacy",
    /** e.g. "https://wa.me/234…" — Unconfirmed */
    whatsapp: null as string | null,
    /** Google review link — Unconfirmed */
    googleReview: null as string | null,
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
