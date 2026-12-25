import { z } from "zod";
import { listNights, MAX_NIGHT_BODY, nightError, nightSchema, saveNight } from "@/lib/admin/nights";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { readBody, reply } from "@/lib/api";
import { objectId } from "@/lib/validators";
import { Night } from "@/models/Night";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const gone = () => reply({ error: "That Night isn’t there any more. Refresh the page." }, 404);

async function save(body: Record<string, unknown> | null, id?: string) {
  const p = nightSchema.safeParse(body);
  if (!p.success) return badRequest(nightError(p.error));
  const saved = await saveNight(p.data, { id });
  if (saved === "past") return badRequest("That date has already passed.");
  return saved ? reply({ ok: true }) : gone();
}

export const GET = staffRoute("nights", async () => reply(await listNights()));

export const POST = staffRoute("add night", async (req) => save(await readBody(req, MAX_NIGHT_BODY)));

export const PUT = staffRoute("edit night", async (req) => {
  const body = await readBody(req, MAX_NIGHT_BODY);
  const id = objectId.safeParse(body?.id);
  return id.success ? save(body, id.data) : badRequest();
});

/** Hide a Night from guests, or show it again. */
export const PATCH = staffRoute("night switch", async (req) => {
  const p = z.object({ id: objectId, active: z.boolean() }).strict().safeParse(await readBody(req));
  if (!p.success) return badRequest();
  const r = await Night.updateOne({ _id: p.data.id }, { $set: { active: p.data.active } });
  return r.matchedCount ? reply({ ok: true }) : gone();
});

export const DELETE = staffRoute("delete night", async (req) => {
  const id = objectId.safeParse(new URL(req.url).searchParams.get("id"));
  if (!id.success) return badRequest();
  const r = await Night.deleteOne({ _id: id.data });
  return r.deletedCount ? reply({ ok: true }) : gone();
});
