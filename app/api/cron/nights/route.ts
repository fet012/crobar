import { cronRoute } from "@/lib/cron";
import { sendNightsEmails } from "@/lib/nightsJob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every 15 minutes on Mondays from cPanel (README, "Scheduled jobs"). Sends from 10am, Lagos time. */
export const GET = cronRoute("nights", () => sendNightsEmails());
