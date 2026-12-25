import { lagosDate } from "./lagos";

export const RANGES = ["today", "yesterday", "7d", "30d", "all"] as const;
export type Range = (typeof RANGES)[number];

const DAY = 864e5; // Lagos has no daylight saving, so every day is 24 hours

/** First and last Lagos day of a range, inclusive. `from: null` = since the beginning. */
export function datesInRange(range: Range, now = new Date()): { from: string | null; to: string } {
  const ago = (n: number) => lagosDate(new Date(now.getTime() - n * DAY));
  if (range === "yesterday") return { from: ago(1), to: ago(1) };
  if (range === "all") return { from: null, to: ago(0) };
  return { from: ago({ today: 0, "7d": 6, "30d": 29 }[range]), to: ago(0) };
}

/** Every "YYYY-MM-DD" from `from` to `to`, inclusive. */
export function eachDate(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** 0 = Monday … 6 = Sunday. */
export const weekdayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
