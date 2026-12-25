import { Fixture } from "@/models/Fixture";
import { Night, type NightDoc } from "@/models/Night";
import { addDays, dayLabel, formatKickoff, lagosTime, weekdayOf } from "./lagos";

/** A Night as guests see it, with the Lagos dates it's on (at least one, earliest first). */
export type NightInfo = { id: string; title: string; description: string; startTime: string; image: string | null; dates: string[] };

type Rule = Pick<NightDoc, "date" | "weekday" | "quietDayOnly">;

/** The dates a Night is on, from `from` for `days` days. Weekly ones marked "quiet days only" skip `matchDays`. */
export function nightDates(n: Rule, from: string, days: number, matchDays: ReadonlySet<string>): string[] {
  return Array.from({ length: days }, (_, i) => addDays(from, i)).filter(
    (d) => (n.date ? n.date === d : n.weekday === weekdayOf(d)) && !(n.quietDayOnly && matchDays.has(d)),
  );
}

/**
 * Lagos dates with a match on the big screen. A match whose time isn't known yet counts, because its date is
 * known; so does one that has finished, or a skipped Night would reappear at the final whistle.
 */
export async function bigScreenDays(from: string, days: number): Promise<Set<string>> {
  const dates = await Fixture.distinct("lagosDate", {
    showing: true,
    status: { $in: ["scheduled", "finished"] },
    suppressed: { $ne: true },
    lagosDate: { $gte: from, $lte: addDays(from, days - 1) },
  });
  return new Set(dates.filter((d): d is string => !!d));
}

/** Nights guests can come to, soonest first. Caller must have called dbConnect(). */
export async function upcomingNights(from: string, days: number): Promise<NightInfo[]> {
  const [nights, matchDays] = await Promise.all([Night.find({ active: true }).lean(), bigScreenDays(from, days)]);
  return nights
    .map((n) => ({
      id: String(n._id),
      title: n.title,
      description: n.description ?? "",
      startTime: n.startTime,
      image: n.image ?? null,
      dates: nightDates(n, from, days, matchDays),
    }))
    .filter((n) => n.dates.length)
    .sort(soonest);
}

export const soonest = (a: NightInfo, b: NightInfo) => (a.dates[0] + a.startTime).localeCompare(b.dates[0] + b.startTime);

/** "Today, 7pm" or "Wed 6 Jan, 7:30pm". */
export const nightWhen = (n: Pick<NightInfo, "startTime">, date: string, today: string) =>
  `${dayLabel(date, today)}, ${formatKickoff(lagosTime(date, n.startTime))}`;
