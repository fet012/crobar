export type JerseyPattern = "solid" | "stripes" | "hoops" | "halves" | "sash" | "sleeves";

export type JerseyColors = {
  primary: string;
  secondary: string;
  text: string;
  pattern: JerseyPattern;
  numberPanel: boolean;
};

export type PickerTeam = {
  slug: string;
  name: string;
  shortName: string;
  code: string;
  league: "epl" | "laliga";
  colors: JerseyColors;
};

/** Crobar house shirt: shown until a team is picked (brief §3.3). */
export const HOUSE_SHIRT: JerseyColors = {
  primary: "#0B2A1E",
  secondary: "#D9A441",
  text: "#D9A441",
  pattern: "solid",
  numberPanel: false,
};

export const LEAGUE_NAMES: Record<PickerTeam["league"], string> = {
  epl: "Premier League",
  laliga: "La Liga",
};
