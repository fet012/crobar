import { Big_Shoulders_Display, Graduate, Jost } from "next/font/google";

// Self-hosted by next/font (served from our own origin; the CSP blocks Google Fonts links).
// display: "block" + preload, latin only, so the block period is normally under 300 ms.

/** Body and UI. Variable font: one file covers 300–600. From Crobar's own files. */
export const jost = Jost({
  subsets: ["latin"],
  display: "block",
  // No metric-matched Arial fallback: Android renders Arial as Roboto (brief §3.2).
  adjustFontFallback: false,
  variable: "--font-jost",
  weight: "variable",
});

/** Headlines, scoreboard numbers, kick-off times. */
export const shoulders = Big_Shoulders_Display({
  subsets: ["latin"],
  display: "block",
  // No metric-matched Arial fallback: Android renders Arial as Roboto (brief §3.2).
  adjustFontFallback: false,
  variable: "--font-shoulders",
  weight: ["800", "900"],
});

/** Shirt lettering ONLY (jersey name and number). Nowhere else. */
export const graduate = Graduate({
  subsets: ["latin"],
  display: "block",
  // No metric-matched Arial fallback: Android renders Arial as Roboto (brief §3.2).
  adjustFontFallback: false,
  variable: "--font-graduate",
  weight: "400",
});
