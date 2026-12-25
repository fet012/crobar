import { Types } from "mongoose";
import { z } from "zod";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { listVisits } from "@/lib/admin/visits";
import { readBody, reply } from "@/lib/api";
import { RANGES } from "@/lib/dateRange";
import { objectId } from "@/lib/validators";
import { recordVisit } from "@/lib/visits";
import { Member } from "@/models/Member";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const query = z.object({ range: z.enum(RANGES).default("7d"), page: z.coerce.number().int().min(1).max(10_000).default(1) });

export const GET = staffRoute("visits", async (req) => {
  const q = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  return q.success ? reply(await listVisits(q.data.range, q.data.page)) : badRequest();
});

/** Log today's visit for a member who has no phone with them. */
export const POST = staffRoute("log visit", async (req, staff) => {
  const id = objectId.safeParse((await readBody(req))?.memberId);
  if (!id.success) return badRequest();
  if (!(await Member.exists({ _id: id.data }))) return reply({ error: "That member is gone." }, 404);
  const count = await recordVisit(new Types.ObjectId(id.data), new Date(), "staff", staff._id);
  return reply({ logged: count !== null });
});
