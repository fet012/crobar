import type { PickerTeam } from "@/components/jersey/types";
import { Team } from "@/models/Team";
import { dbConnect } from "./db";
import { currentDraw } from "./draw";
import { TEAM_SEED } from "./teams.seed";
import { orNull } from "./withTimeout";

type Source = Pick<PickerTeam, "slug" | "name" | "shortName" | "code" | "league"> & { colors: PickerTeam["colors"] };

const toPicker = ({ slug, name, shortName, code, league, colors: c }: Source): PickerTeam => ({
  slug, name, shortName, code, league,
  colors: { primary: c.primary, secondary: c.secondary, text: c.text, pattern: c.pattern, numberPanel: c.numberPanel },
});

/** Teams (with admin-edited colours) and whether the draw is open. A slow or missing database never blocks the form. */
export async function loadJoinPage(): Promise<{ teams: PickerTeam[]; drawOpen: boolean }> {
  const fromDb = async () => {
    await dbConnect();
    const [teams, draw] = await Promise.all([
      Team.find({ active: true }).sort({ sort: 1 }).lean(),
      currentDraw(new Date()),
    ]);
    return { teams: teams.map((t) => toPicker(t as unknown as Source)), drawOpen: !!draw };
  };
  const data = await orNull(fromDb, 3000);
  if (data?.teams.length) return data;
  return { teams: [...TEAM_SEED].sort((a, b) => a.sort - b.sort).map(toPicker), drawOpen: false };
}
