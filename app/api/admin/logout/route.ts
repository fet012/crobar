import { reply } from "@/lib/api";
import { sessionCookie } from "@/lib/staff";

export async function POST() {
  return reply({ ok: true }, 200, { "Set-Cookie": sessionCookie() });
}
