import { timingSafeEqual } from "node:crypto";
import { CronRun, type CronRunDoc } from "@/models/CronRun";
import { logFailure, reply } from "./api";
import { dbConnect } from "./db";
import { sha256 } from "./tokens";

/** Run a job and record how it went, so staff can see when one stops working. Rethrows failures. */
export async function recordRun<T>(job: CronRunDoc["job"], run: () => Promise<T>): Promise<T> {
  const at = new Date();
  const save = (r: { ok: boolean; result?: unknown; error?: string }) =>
    CronRun.create({ job, at, durationMs: Date.now() - at.getTime(), ...r }).catch((e) => logFailure(`record ${job}`, e));
  try {
    const result = await run();
    await save({ ok: true, result });
    return result;
  } catch (e) {
    await save({ ok: false, error: (e instanceof Error ? e.message : "Unknown error").slice(0, 500) });
    throw e;
  }
}

/** A route for cPanel's scheduled jobs: needs "Authorization: Bearer <CRON_SECRET>". */
export function cronRoute(job: CronRunDoc["job"], run: () => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    const secret = process.env.CRON_SECRET;
    const sent = req.headers.get("authorization") ?? "";
    // Hashed so both sides are the same length for the constant-time comparison.
    if (!secret || !timingSafeEqual(Buffer.from(sha256(sent)), Buffer.from(sha256(`Bearer ${secret}`)))) {
      return reply({ error: "Not allowed." }, 401);
    }
    try {
      await dbConnect();
      return reply(await recordRun(job, run));
    } catch (e) {
      logFailure(`cron ${job}`, e);
      return reply({ error: "The job failed." }, 500);
    }
  };
}
