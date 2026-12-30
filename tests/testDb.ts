import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach, inject, vi } from "vitest";
import { dbConnect } from "@/lib/db";
import { venueConfig } from "@/lib/venue.config";
import { ensureIndexes, seedTeams } from "@/scripts/_db";

/** Connect this test file to its own throwaway database. Never touches the MONGODB_URI in .env.local. */
export function useTestDb(name: string) {
  beforeAll(async () => {
    const uri = new URL(inject("mongoUri"));
    uri.pathname = `/${name}`;
    process.env.MONGODB_URI = uri.toString();
    await dbConnect();
    await ensureIndexes(false);
    await seedTeams();
  });
  beforeEach(async () => {
    for (const c of ["members", "visits", "draws", "drawentries", "settings", "ratelimits", "fixtures", "emailsends", "staffusers", "exportlogs", "erasures", "cronruns", "nights"]) {
      await mongoose.connection.collection(c).deleteMany({});
    }
  });
  afterAll(() => mongoose.disconnect());
}

export const joinBody = (over: Record<string, unknown> = {}) => ({
  from: "qr",
  fullName: "Ade Bello",
  email: "ade@example.com",
  phoneCountry: "NG",
  phone: "0803 123 4567",
  teamSlug: "arsenal",
  shirtName: "ADE",
  shirtNumber: "9",
  age18: true,
  marketing: over.from === "home", // joining from home is only for match-day emails
  ...over,
});

/** Pretend to be Resend. Returns the requests it received; nothing leaves this computer. */
export function fakeResend(respond: () => Response | Promise<Response> = () => Response.json({ id: "re_123" })) {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  vi.stubEnv("EMAIL_FROM", "Crobar <hello@send.example.com>");
  vi.stubEnv("EMAIL_REPLY_TO", "replies@example.com");
  const sent: { url: string; headers: Headers; body: Record<string, any> }[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({ url: String(url), headers: new Headers(init.headers), body: JSON.parse(String(init.body)) });
    return respond();
  });
  return sent;
}

/** Sign in as a new staff member. Returns their id and a request builder that sends the session cookie. */
export async function signIn(email = "boss@example.com") {
  vi.stubEnv("SESSION_SECRET", "test-secret-that-is-long-enough-for-hs256");
  const { createSession, hashPassword } = await import("@/lib/staff");
  const { StaffUser } = await import("@/models");
  const u = await StaffUser.create({ email, name: "Boss", passwordHash: await hashPassword("correct horse") });
  const token = await createSession(u);
  const req = (path: string, method = "GET", body?: unknown) =>
    new Request(`http://localhost/api/admin/${path}`, {
      method,
      headers: { cookie: `other=1; crobar_staff=${token}` },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { id: String(u._id), token, req };
}

/** Fill in (or clear) the business details that marketing emails need. */
export const setBusiness = (legalEntity: string | null = "Test Bar Ltd", postalAddress: string | null = "1 Test Street, Lagos") =>
  void Object.assign(venueConfig, { legalEntity, postalAddress });
