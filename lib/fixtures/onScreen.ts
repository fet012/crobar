import type { StripFixture } from "@/components/links/ScoreboardStrip";
import { dbConnect } from "../db";
import { orNull } from "../withTimeout";
import { nextMatch } from "./next";

/** The next match on Crobar's screens. A slow or missing database never holds up the links page. */
export async function loadNextOnScreen(): Promise<StripFixture | null> {
  const m = await orNull(async () => {
    await dbConnect();
    return nextMatch({ showing: true });
  }, 1500);
  return m && { ...m, kickoffAt: new Date(m.kickoffAt) };
}
