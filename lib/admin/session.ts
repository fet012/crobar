import { cookies } from "next/headers";
import { dbConnect } from "../db";
import { STAFF_COOKIE, staffFromToken } from "../staff";

/** The signed-in staff member, for server pages. API routes use staffRoute(). */
export async function currentStaff() {
  const token = cookies().get(STAFF_COOKIE)?.value;
  if (!token) return null;
  await dbConnect();
  return staffFromToken(token);
}
