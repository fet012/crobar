/**
 * Popup shown once per phone or browser, the first time the links page opens. null switches it off.
 * For a new announcement, change `id` too, so people who saw the last one see this one.
 */
export const ANNOUNCEMENT: { id: string; title: string; lead: string; body: string; button: string } | null = {
  id: "crobar-var",
  title: "Crobar VAR",
  lead: "Coming soon.",
  body: "Our new podcast, recorded right here at Crobar.",
  button: "Got it",
};
