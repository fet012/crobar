import { cronRoute } from "@/lib/cron";
import { sendMatchdayEmails } from "@/lib/fixtures/matchday";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Every 15 minutes from cPanel (README, "Scheduled jobs"). */
export const GET = cronRoute("matchday", () => sendMatchdayEmails());
