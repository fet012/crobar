// npm run db:indexes — create every index on the database in MONGODB_URI.
import "./_env";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { ensureIndexes } from "./_db";

(async () => {
  await dbConnect();
  console.log(`Creating indexes on "${mongoose.connection.name}"…`);
  await ensureIndexes();
  await mongoose.disconnect();
  console.log("Done.");
})().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
