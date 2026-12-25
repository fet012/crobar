import { staffRoute } from "@/lib/admin/route";
import { logFailure, reply } from "@/lib/api";
import { recordRun } from "@/lib/cron";
import { syncFixtures } from "@/lib/fixtures/sync";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** "Update now". The feed allows 10 requests a minute and each run uses up to 3. */
export const POST = staffRoute("sync matches", async () => {
  const limit = await rateLimit({ bucket: "sync", id: "all", limit: 2, windowSec: 60 });
  if (!limit.ok) return reply({ error: "Just updated. Give it a minute and try again." }, 429);
  try {
    return reply(await recordRun("fixtures", () => syncFixtures()));
  } catch (e) {
    logFailure("sync matches", e);
    return reply({ error: "The fixture service didn’t answer properly. The matches below haven’t changed. Try again in a few minutes." }, 502);
  }
});
