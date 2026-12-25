// Launch team list (owner's decision, 25 Dec 2026): 10 Premier League + 5 La Liga. These two
// leagues only. Colours are approximations of club colours (Unconfirmed), edited in admin.
// Colours only: never crests or kit-maker marks.
import type { JERSEY_PATTERNS, LEAGUES } from "@/models/Team";

type Pattern = (typeof JERSEY_PATTERNS)[number];
type League = (typeof LEAGUES)[number];
export type TeamSeed = {
  slug: string;
  name: string;
  shortName: string;
  code: string;
  league: League;
  colors: { primary: string; secondary: string; text: string; pattern: Pattern; numberPanel: boolean };
  aliases: string[];
  sort: number;
};

const t = (
  sort: number,
  league: League,
  slug: string,
  name: string,
  shortName: string,
  code: string,
  primary: string,
  secondary: string,
  text: string,
  pattern: Pattern = "solid",
  aliases: string[] = [],
): TeamSeed => ({
  slug,
  name,
  shortName,
  code,
  league,
  // Striped shirts get a solid number panel (in the primary colour), as real kits do.
  colors: { primary, secondary, text, pattern, numberPanel: pattern === "stripes" },
  aliases,
  sort,
});

export const TEAM_SEED = [
  // Premier League
  t(10, "epl", "arsenal", "Arsenal", "Arsenal", "ARS", "#DB0007", "#FFFFFF", "#FFFFFF", "solid", ["Arsenal FC"]),
  t(20, "epl", "chelsea", "Chelsea", "Chelsea", "CHE", "#034694", "#FFFFFF", "#FFFFFF", "solid", ["Chelsea FC"]),
  t(30, "epl", "liverpool", "Liverpool", "Liverpool", "LIV", "#C8102E", "#F6EB61", "#FFFFFF", "solid", ["Liverpool FC"]),
  t(40, "epl", "manchester-city", "Manchester City", "Man City", "MCI", "#6CABDD", "#1C2C5B", "#1C2C5B", "solid", ["Man City", "Manchester City FC"]),
  t(50, "epl", "manchester-united", "Manchester United", "Man United", "MUN", "#DA291C", "#000000", "#FFFFFF", "solid", ["Man Utd", "Man United", "Manchester United FC"]),
  t(60, "epl", "tottenham", "Tottenham Hotspur", "Tottenham", "TOT", "#FFFFFF", "#132257", "#132257", "solid", ["Spurs", "Tottenham Hotspur FC"]),
  t(70, "epl", "newcastle", "Newcastle United", "Newcastle", "NEW", "#000000", "#FFFFFF", "#FFFFFF", "stripes", ["Newcastle United FC"]),
  t(80, "epl", "aston-villa", "Aston Villa", "Aston Villa", "AVL", "#670E36", "#95BFE5", "#FFFFFF", "sleeves", ["Aston Villa FC", "Villa"]),
  t(90, "epl", "west-ham", "West Ham United", "West Ham", "WHU", "#7A263A", "#1BB1E7", "#FFFFFF", "sleeves", ["West Ham United FC", "West Ham"]),
  t(100, "epl", "everton", "Everton", "Everton", "EVE", "#003399", "#FFFFFF", "#FFFFFF", "solid", ["Everton FC"]),
  // La Liga
  t(110, "laliga", "real-madrid", "Real Madrid", "Real Madrid", "RMA", "#FFFFFF", "#FEBE10", "#1D1D5B", "solid", ["Real Madrid CF"]),
  t(120, "laliga", "barcelona", "Barcelona", "Barcelona", "BAR", "#A50044", "#004D98", "#F4D35E", "stripes", ["FC Barcelona", "Barça"]),
  t(130, "laliga", "atletico-madrid", "Atlético Madrid", "Atlético", "ATM", "#CB3524", "#FFFFFF", "#FFFFFF", "stripes", ["Club Atlético de Madrid", "Atletico Madrid", "Atleti"]),
  t(140, "laliga", "sevilla", "Sevilla", "Sevilla", "SEV", "#FFFFFF", "#D71920", "#D71920", "solid", ["Sevilla FC"]),
  t(150, "laliga", "real-betis", "Real Betis", "Real Betis", "BET", "#00954C", "#FFFFFF", "#FFFFFF", "stripes", ["Real Betis Balompié", "Betis"]),
] as const satisfies readonly TeamSeed[];

export type TeamSlug = (typeof TEAM_SEED)[number]["slug"];
export const TEAM_SLUGS = TEAM_SEED.map((t) => t.slug) as [TeamSlug, ...TeamSlug[]];
