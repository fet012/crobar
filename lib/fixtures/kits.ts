import type { JerseyColors, JerseyPattern } from "@/components/jersey/types";
import { plainName } from "./match";

// Shirt colours for clubs that aren't on our team list, for the big-match posters. Approximate club
// colours only: never crests, sponsors or kit-maker marks. Keyed by the feed's name without FC/AFC/CF.
// A club that's missing gets a plain cream shirt.

const kit = (primary: string, secondary: string, pattern: JerseyPattern = "solid"): JerseyColors => ({ primary, secondary, text: secondary, pattern, numberPanel: false });
const PLAIN = kit("#F4EBD6", "#2D5641");

const KITS = new Map(
  Object.entries({
    // Premier League
    "Bournemouth": kit("#C8102E", "#111111", "stripes"),
    "Brentford": kit("#D20000", "#FFFFFF", "stripes"),
    "Brighton & Hove Albion": kit("#0057B8", "#FFFFFF", "stripes"),
    "Coventry City": kit("#6CB4EE", "#FFFFFF"),
    "Crystal Palace": kit("#1B458F", "#C4122E", "stripes"),
    "Fulham": kit("#FFFFFF", "#111111"),
    "Hull City": kit("#F5A12D", "#111111", "stripes"),
    "Ipswich Town": kit("#1F4FA3", "#FFFFFF"),
    "Leeds United": kit("#FFFFFF", "#1D428A"),
    "Nottingham Forest": kit("#DD0000", "#FFFFFF"),
    "Sunderland": kit("#EB172B", "#FFFFFF", "stripes"),
    // La Liga
    "Athletic Club": kit("#EE2523", "#FFFFFF", "stripes"),
    "CA Osasuna": kit("#B5121B", "#0A1F44"),
    "RCD Espanyol de Barcelona": kit("#1C75BC", "#FFFFFF", "stripes"),
    "Getafe": kit("#0055A5", "#FFFFFF"),
    "Málaga": kit("#3A8DDE", "#FFFFFF", "stripes"),
    "Rayo Vallecano de Madrid": kit("#FFFFFF", "#E53027", "sash"),
    "Levante UD": kit("#9E1B34", "#1D4E9E", "stripes"),
    "Real Sociedad de Fútbol": kit("#0067B1", "#FFFFFF", "stripes"),
    "Villarreal": kit("#FFE667", "#005187"),
    "Valencia": kit("#FFFFFF", "#111111"),
    "Deportivo Alavés": kit("#0761AF", "#FFFFFF", "stripes"),
    "Elche": kit("#FFFFFF", "#05642C"),
    "RC Celta de Vigo": kit("#8AC3EE", "#FFFFFF"),
    "RC Deportivo La Coruña": kit("#1D5BB5", "#FFFFFF", "stripes"),
    "Real Racing Club de Santander": kit("#FFFFFF", "#0F7A3D"),
    // Champions League
    "Borussia Dortmund": kit("#FDE100", "#111111"),
    "Bayern München": kit("#DC052D", "#FFFFFF"),
    "VfB Stuttgart": kit("#FFFFFF", "#E32219"),
    "RB Leipzig": kit("#FFFFFF", "#DD0741"),
    "AS Roma": kit("#8E1F2F", "#F0BC42"),
    "Internazionale Milano": kit("#0068A8", "#111111", "stripes"),
    "SSC Napoli": kit("#12A0D7", "#FFFFFF"),
    "Como 1907": kit("#1F5FAE", "#FFFFFF"),
    "Sporting Clube de Portugal": kit("#008057", "#FFFFFF", "hoops"),
    "Porto": kit("#00428C", "#FFFFFF", "stripes"),
    "Lille OSC": kit("#E01E13", "#20325F"),
    "Paris Saint-Germain": kit("#0A2A5E", "#DA291C"),
    "Racing Club de Lens": kit("#FFE100", "#E2001A", "stripes"),
    "Galatasaray SK": kit("#A90432", "#FDB912", "halves"),
    "Fenerbahçe SK": kit("#FFED00", "#163962", "stripes"),
    "PSV": kit("#ED1C24", "#FFFFFF", "stripes"),
    "Feyenoord Rotterdam": kit("#E4002B", "#FFFFFF", "halves"),
    "Club Brugge KV": kit("#0078BF", "#111111", "stripes"),
    "SK Slavia Praha": kit("#D7141A", "#FFFFFF", "halves"),
    "FK Shakhtar Donetsk": kit("#F58220", "#111111"),
    "PAE AEK": kit("#FFD400", "#111111"),
    "LASK Linz": kit("#111111", "#FFFFFF"),
    "Viking FK": kit("#14284B", "#FFFFFF"),
    "FK Bodø/Glimt": kit("#FFDD00", "#111111"),
    "ŠK Slovan Bratislava": kit("#6CB4EE", "#FFFFFF"),
  }).map(([name, k]) => [plainName(name), k]),
);

export const kitFor = (clubName: string): JerseyColors => KITS.get(plainName(clubName)) ?? PLAIN;
