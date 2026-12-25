import type { Model } from "mongoose";
import * as allModels from "@/models";
import { Team } from "@/models/Team";
import { TEAM_SEED } from "@/lib/teams.seed";

/** Create every index declared in the models (non-destructive: never drops an index). */
export async function ensureIndexes(log = true) {
  for (const [name, m] of Object.entries(allModels) as [string, Model<unknown>][]) {
    await m.createCollection().catch(() => undefined); // exists already → fine
    await m.createIndexes();
    if (log) {
      const idx = await m.collection.indexes();
      const desc = idx
        .filter((i) => i.name !== "_id_")
        .map((i) => `${Object.keys(i.key).join("+")}${i.unique ? " (unique)" : ""}${i.expireAfterSeconds !== undefined ? " (ttl)" : ""}`);
      console.log(`  ${name.padEnd(11)} ${desc.join(", ") || "—"}`);
    }
  }
}

/**
 * Insert missing teams by slug. Existing teams are left alone so admin edits survive a re-seed,
 * unless `reset` is true (then names, colours, aliases and sort are overwritten from the seed).
 */
export async function seedTeams({ reset = false } = {}) {
  let created = 0;
  let updated = 0;
  for (const s of TEAM_SEED) {
    const { slug, ...fields } = s;
    const res = await Team.updateOne(
      { slug },
      reset ? { $set: fields, $setOnInsert: { slug, active: true } } : { $setOnInsert: { slug, ...fields, active: true } },
      { upsert: true, runValidators: true },
    );
    if (res.upsertedCount) created++;
    else if (res.modifiedCount) updated++;
  }
  return { created, updated, total: await Team.countDocuments() };
}
