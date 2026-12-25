import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { StaffUser } from "@/models/StaffUser";
import { email, requiredText } from "./validators";

export const STAFF_COOKIE = "crobar_staff";
const WEEK = 7 * 24 * 3600;

/** bcrypt ignores everything after 72 bytes, so longer passwords are refused. */
export const password = z
  .string()
  .min(10, "Use at least 10 characters.")
  .refine((s) => Buffer.byteLength(s) <= 72, "That password is too long.");
export const newStaffSchema = z.object({ name: requiredText(80, "Add their name."), email, password });

function key(): Uint8Array {
  const s = process.env.SESSION_SECRET ?? "";
  // No development fallback: a guessable secret would let anyone into the guest list.
  if (s.length < 32) {
    // The name is what reaches the log (logFailure).
    throw Object.assign(new Error("SESSION_SECRET must be set to at least 32 characters"), { name: "SESSION_SECRET missing or too short" });
  }
  return new TextEncoder().encode(s);
}

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);

type Session = { _id: unknown; sessionVersion?: number | null };

export async function createSession(staff: Session): Promise<string> {
  return new SignJWT({ v: staff.sessionVersion ?? 1 })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(staff._id))
    .setIssuedAt()
    .setExpirationTime(`${WEEK}s`)
    .sign(key());
}

/** The signed-in staff member, or null. Checked against the database each time, so removal is immediate. */
export async function staffFromToken(token: string | undefined) {
  if (!token) return null;
  let id: string | undefined, version: unknown;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    id = payload.sub;
    version = payload.v;
  } catch {
    return null;
  }
  if (!id || typeof version !== "number") return null;
  return StaffUser.findOne({ _id: id, active: true, sessionVersion: version }, { name: 1, email: 1 }).lean();
}

// Compared against when the email is unknown, so the reply takes just as long either way.
let decoy: Promise<string> | undefined;

/** The staff member if the password is right, else null. */
export async function checkPassword(emailAddress: string, plain: string) {
  const u = await StaffUser.findOne({ email: emailAddress, active: true }).select("+passwordHash").lean();
  const ok = await bcrypt.compare(plain, u?.passwordHash ?? (await (decoy ??= hashPassword("nobody"))));
  return u && ok ? u : null;
}

/** Set-Cookie value. No token = sign out. */
export function sessionCookie(token?: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  // Lax: the browser never sends it with a POST or DELETE that starts on another site.
  return `${STAFF_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? WEEK : 0}${secure}`;
}
