// Lagos time helpers. Africa/Lagos is UTC+1 all year (no daylight saving).
// Never rely on the server's time zone: cPanel servers often run UTC or US time.

const TZ = "Africa/Lagos";

/** "6:30pm" — 12-hour, lowercase am/pm, Lagos time. Minutes dropped on the hour ("8pm"). */
export function formatKickoff(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(d);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const period = (parts.find((p) => p.type === "dayPeriod")?.value ?? "").toLowerCase().replace(/\./g, "");
  return minute === "00" ? `${hour}${period}` : `${hour}:${minute}${period}`;
}

/** "Sat 4 Jan", Lagos time. */
export function formatDay(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
}

/** "4 Jan 2027, 18:30", Lagos time. */
export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}

/** "Sunday 31 January", Lagos time. */
export function formatLongDay(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d);
}

/** "YYYY-MM-DD" for the Lagos calendar day of an instant. */
export function lagosDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/**
 * Is `now` inside the opening hours ("HH:mm", Lagos time)? Closing after midnight is fine ("12:00"–"02:00").
 * null = hours not confirmed by the owner yet → treated as open, so visits still count.
 */
export function isWithinOpeningHours(hours: { open: string; close: string } | null, now: Date): boolean {
  if (!hours) return true;
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const { open, close } = hours;
  return open < close ? t >= open && t < close : t >= open || t < close;
}
