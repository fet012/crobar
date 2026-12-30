import mongoose from "mongoose";
import { reply } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { orNull } from "@/lib/withTimeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Called every 2 minutes from cPanel so the host doesn't put the app to sleep (README, "Scheduled jobs"). Says nothing about why it failed. */
export async function GET() {
  const ok = await orNull(async () => {
    await dbConnect();
    await mongoose.connection.db!.admin().ping();
    return true;
  }, 5000);
  return reply({ ok: !!ok }, ok ? 200 : 503);
}
