// npm run seed:teams            — create indexes, then insert missing teams (keeps admin edits)
// npm run seed:teams -- --reset — also overwrite existing teams' names and colours from the seed
import "./_env";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/db";
import { ensureIndexes, seedTeams } from "./_db";

(async () => {
  const reset = process.argv.includes("--reset");
  await dbConnect();
  console.log(`Database "${mongoose.connection.name}". Indexes:`);
  await ensureIndexes();
  const r = await seedTeams({ reset });
  console.log(`Teams: ${r.created} created, ${r.updated} updated, ${r.total} in total.`);
  await mongoose.disconnect();
})().catch(async (e) => {
  console.error(e instanceof Error ? e.message : e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
