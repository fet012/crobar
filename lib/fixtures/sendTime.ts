/**
 * When a match's emails are due. Kick-off from noon, Lagos time: 9am that day. Earlier: 6pm the day before.
 * Lagos is UTC+1 all year, so this works whatever the server's time zone.
 */
export function matchdaySendAt(kickoffAt: Date): Date {
  const HOUR = 36e5;
  const local = new Date(kickoffAt.getTime() + HOUR); // its UTC fields read as Lagos time
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnight + (local.getUTCHours() >= 12 ? 9 : -6) * HOUR - HOUR);
}

/** An email this close to kick-off is no use to anyone. */
export const LAST_CALL_MS = 60 * 60_000;
