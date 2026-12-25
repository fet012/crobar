import { logFailure, reply } from "../api";
import { dbConnect } from "../db";
import { STAFF_COOKIE, staffFromToken } from "../staff";

export type SignedInStaff = NonNullable<Awaited<ReturnType<typeof staffFromToken>>>;

/** Wraps every admin route: 401 unless signed in, and a plain 500 if something breaks. */
export function staffRoute(name: string, handler: (req: Request, staff: SignedInStaff) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      await dbConnect();
      const cookie = req.headers.get("cookie") ?? "";
      const token = cookie.split(/;\s*/).find((c) => c.startsWith(`${STAFF_COOKIE}=`))?.slice(STAFF_COOKIE.length + 1);
      const staff = await staffFromToken(token);
      if (!staff) return reply({ error: "Please sign in again." }, 401);
      return await handler(req, staff);
    } catch (e) {
      logFailure(`admin ${name}`, e);
      return reply({ error: "Something went wrong. Try again." }, 500);
    }
  };
}

export const badRequest = (error = "That didn’t look right. Check it and try again.") => reply({ error }, 400);
