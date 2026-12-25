import type { Config } from "tailwindcss";

// Colour tokens from Crobar's menu CSS (CROBAR-BRIEF.md §3.1).
// Font stacks contain no Roboto and no system-ui (§3.2): Android renders those as Roboto.
const config: Config = {
  // Every lib/* file that holds class strings must be listed (Indigo lesson 14).
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      pitch: "#0B2A1E",
      "pitch-deep": "#071C14",
      turf: "#11382A",
      "turf-2": "#0F3123",
      line: "#2D5641",
      cream: "#F4EBD6",
      sage: "#AEBFB2",
      gold: "#D9A441",
      "gold-2": "#C9A35C",
      flag: "#F08A6E",
      white: "#FFFFFF",
      // Admin charts on white only. Checked for colour-blind separation; always shown with their numbers.
      "chart-match": "#C98A1B",
      "chart-quiet": "#1F7A54",
    },
    fontFamily: {
      sans: ["var(--font-jost)", '"Century Gothic"', '"Avenir Next"', '"Trebuchet MS"', "sans-serif"],
      display: ["var(--font-shoulders)", "Impact", '"Arial Narrow"', "sans-serif"],
      shirt: ["var(--font-graduate)", '"Rockwell"', "serif"],
    },
    extend: {
      fontSize: {
        // [size, line-height] from the §3.2 type scale (mobile first)
        hero: ["56px", { lineHeight: "0.92", letterSpacing: "-0.01em" }],
        h1: ["40px", { lineHeight: "1" }],
        h2: ["28px", { lineHeight: "1.05" }],
        score: ["32px", { lineHeight: "1" }],
        "body-l": ["18px", { lineHeight: "1.5" }],
        body: ["16px", { lineHeight: "1.55" }],
        small: ["14px", { lineHeight: "1.45" }],
        legal: ["13px", { lineHeight: "1.45" }],
        button: ["17px", { lineHeight: "1" }],
      },
      borderRadius: { panel: "4px" },
      maxWidth: { links: "440px", pitch: "600px", form: "520px" },
      transitionTimingFunction: { crobar: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      // Brief §3.2 Motion. Removed under prefers-reduced-motion (globals.css).
      keyframes: {
        "jersey-settle": { from: { transform: "scale(0.97)" }, to: { transform: "scale(1)" } },
        chalk: { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "0" } },
        "sheet-in": { from: { transform: "translateY(100%)" }, to: { transform: "translateY(0)" } },
        dot: { "0%, 100%": { opacity: "0.25" }, "50%": { opacity: "1" } },
        "jersey-stamp": { from: { transform: "rotate(-4deg) scale(1.06)" }, to: { transform: "rotate(0) scale(1)" } },
      },
      animation: {
        "jersey-settle": "jersey-settle 180ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        chalk: "chalk 1100ms cubic-bezier(0.2, 0.8, 0.2, 1) 1",
        "sheet-in": "sheet-in 200ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        dot: "dot 960ms ease-in-out infinite",
        "jersey-stamp": "jersey-stamp 220ms cubic-bezier(0.2, 0.8, 0.2, 1) 1",
      },
    },
  },
  plugins: [],
};

export default config;
