import { z } from "zod";
import { listMatches, matchError, MatchProblem, matchSchema, saveMatch, setCancelled } from "@/lib/admin/matches";
import { badRequest, staffRoute, type SignedInStaff } from "@/lib/admin/route";
import { readBody, reply } from "@/lib/api";
import { objectId } from "@/lib/validators";
import { Fixture } from "@/models/Fixture";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const gone = () => reply({ error: "That match can’t be changed here. Refresh the page." }, 404);

async function save(body: Record<string, unknown> | null, staff: SignedInStaff, id?: string) {
  const p = matchSchema.safeParse(body);
  if (!p.success) return badRequest(matchError(p.error));
  try {
    const saved = await saveMatch(p.data, { id, staffId: staff._id });
    return saved ? reply(saved) : gone();
  } catch (e) {
    if (e instanceof MatchProblem) return badRequest(e.message);
    throw e;
  }
}

export const GET = staffRoute("matches", async () => reply(await listMatches()));

export const POST = staffRoute("add match", async (req, staff) => save(await readBody(req), staff));

/** Change a match that was added by hand. */
export const PUT = staffRoute("edit match", async (req, staff) => {
  const body = await readBody(req);
  const id = objectId.safeParse(body?.id);
  return id.success ? save(body, staff, id.data) : badRequest();
});

/** The big-screen switch (any match), or cancel and restore (hand-added ones only). */
export const PATCH = staffRoute("match switch", async (req) => {
  const p = z
    .union([z.object({ id: objectId, showing: z.boolean() }).strict(), z.object({ id: objectId, cancelled: z.boolean() }).strict()])
    .safeParse(await readBody(req));
  if (!p.success) return badRequest();
  const { data } = p;
  const found =
    "showing" in data
      ? (await Fixture.updateOne({ _id: data.id }, { $set: { showing: data.showing } })).matchedCount > 0
      : await setCancelled(data.id, data.cancelled);
  return found ? reply({ ok: true }) : gone();
});
