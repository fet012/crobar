import { z } from "zod";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { readBody, reply } from "@/lib/api";
import { isDuplicateKey } from "@/lib/db";
import { createSession, hashPassword, newStaffSchema, password, sessionCookie } from "@/lib/staff";
import { objectId } from "@/lib/validators";
import { StaffUser } from "@/models/StaffUser";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type StaffRow = { id: string; name: string; email: string; lastLogin: string | null; you: boolean };

export const GET = staffRoute("staff", async (_req, me) => {
  const users = await StaffUser.find({ active: true }).sort({ name: 1 }).lean();
  const staff: StaffRow[] = users.map((u) => ({
    id: String(u._id),
    name: u.name ?? "",
    email: u.email,
    lastLogin: u.lastLoginAt?.toISOString() ?? null,
    you: String(u._id) === String(me._id),
  }));
  return reply({ staff });
});

export const POST = staffRoute("add staff", async (req) => {
  const p = newStaffSchema.safeParse(await readBody(req));
  if (!p.success) return badRequest(p.error.issues[0]?.path[0] === "email" ? "Check the email address." : p.error.issues[0]?.message);
  const { name, email } = p.data;
  const passwordHash = await hashPassword(p.data.password);
  try {
    await StaffUser.create({ name, email, passwordHash });
  } catch (e) {
    if (!isDuplicateKey(e)) throw e;
    // Someone who was removed is being added back.
    const back = await StaffUser.updateOne(
      { email, active: false },
      { $set: { name, passwordHash, active: true }, $inc: { sessionVersion: 1 } },
    );
    if (!back.matchedCount) return badRequest("Someone with that email is already on the list.");
  }
  return reply({ ok: true });
});

/** Set a new password. Signs that person out everywhere. */
export const PATCH = staffRoute("staff password", async (req, me) => {
  const p = z.object({ id: objectId, password }).safeParse(await readBody(req));
  if (!p.success) return badRequest(p.error.issues.find((i) => i.path[0] === "password")?.message);
  const u = await StaffUser.findOneAndUpdate(
    { _id: p.data.id, active: true },
    { $set: { passwordHash: await hashPassword(p.data.password) }, $inc: { sessionVersion: 1 } },
    { new: true },
  ).lean();
  if (!u) return reply({ error: "That person is no longer on the list." }, 404);
  const mine = String(u._id) === String(me._id);
  return reply({ ok: true }, 200, mine ? { "Set-Cookie": sessionCookie(await createSession(u)) } : {});
});

export const DELETE = staffRoute("remove staff", async (req, me) => {
  const id = objectId.safeParse(new URL(req.url).searchParams.get("id"));
  if (!id.success) return badRequest();
  if (id.data === String(me._id)) return badRequest("You can’t remove yourself. Ask someone else on the team.");
  await StaffUser.updateOne({ _id: id.data }, { $set: { active: false }, $inc: { sessionVersion: 1 } });
  return reply({ ok: true });
});
