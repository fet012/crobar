import { logEmail, reasonOf } from "./log";
import type { SendResult } from "./send";

export type BatchOptions = { limit: number; paceMs: number; atOnce: number; budgetMs: number };

/**
 * Sends a scheduled job's emails a few at a time. Stops after `limit` emails or `budgetMs`, so a run never
 * outlasts cPanel's request timeout; the next run carries on. `paceMs` keeps it under Resend's 10 requests a second.
 */
export function emailBatch({ limit, paceMs, atOnce, budgetMs }: BatchOptions) {
  const started = performance.now();
  const inFlight = new Set<Promise<void>>();
  const counts: Record<SendResult, number> & { stopped?: string } = { sent: 0, failed: 0, skipped: 0 };
  let tried = 0;
  let failuresInARow = 0;

  return {
    /** Starts one send. false = this run is over, and nothing was started. */
    async add(send: () => Promise<SendResult>): Promise<boolean> {
      if (tried >= limit) counts.stopped = "Reached the limit for one run.";
      else if (performance.now() - started > budgetMs) counts.stopped = "Ran out of time.";
      else if (failuresInARow >= 5) counts.stopped = "Every email is failing.";
      if (counts.stopped) return false;

      tried++;
      const one = (async () => {
        const r = await send();
        counts[r]++;
        if (r === "failed") failuresInARow++;
        else if (r === "sent") failuresInARow = 0;
      })().catch(async (e) => {
        counts.failed++;
        failuresInARow++;
        await logEmail("FAILED", "scheduled", null, `Couldn't build the email: ${reasonOf(e)}`);
      });
      inFlight.add(one);
      void one.finally(() => inFlight.delete(one));
      if (inFlight.size >= atOnce) await Promise.race(inFlight);
      if (paceMs) await new Promise((r) => setTimeout(r, paceMs));
      return true;
    },
    /** Waits for the last ones. */
    async finish() {
      await Promise.all(inFlight);
      return counts;
    },
  };
}
