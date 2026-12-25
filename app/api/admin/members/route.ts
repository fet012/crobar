import { listMembers, memberFilters } from "@/lib/admin/members";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { reply } from "@/lib/api";
import { deleteMember } from "@/lib/deleteMember";
import { objectId } from "@/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = staffRoute("members", async (req) => {
  const f = memberFilters.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  return f.success ? reply(await listMembers(f.data)) : badRequest();
});

export const DELETE = staffRoute("delete member", async (req, staff) => {
  const id = objectId.safeParse(new URL(req.url).searchParams.get("id"));
  if (!id.success) return badRequest();
  return (await deleteMember(id.data, String(staff._id))) ? reply({ ok: true }) : reply({ error: "That member is already gone." }, 404);
});
