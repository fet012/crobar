import { cronRoute } from "@/lib/cron";
import { syncFixtures } from "@/lib/fixtures/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every 3 hours from cPanel (README, "Scheduled jobs"). */
export const GET = cronRoute("fixtures", () => syncFixtures());
