import { afterEach, expect, test, vi } from "vitest";
import { POST as login } from "@/app/api/admin/login/route";
import { POST as logout } from "@/app/api/admin/logout/route";
import { GET as members, DELETE as removeMember } from "@/app/api/admin/members/route";
import { POST as welcome } from "@/app/api/admin/members/welcome/route";
import { GET as visits, POST as logVisit } from "@/app/api/admin/visits/route";
import { GET as exportFile } from "@/app/api/admin/export/route";
import * as staffApi from "@/app/api/admin/staff/route";
import { staffFromToken } from "@/lib/staff";
import { StaffUser } from "@/models";
import { signIn, useTestDb } from "./testDb";

useTestDb("staff");
afterEach(() => vi.unstubAllEnvs());

const post = (body: unknown, ip = "2.2.2.2") =>
  login(new Request("http://localhost/api/admin/login", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify(body) }));
const cookieOf = (res: Response) => res.headers.get("set-cookie") ?? "";
const tokenOf = (res: Response) => /crobar_staff=([^;]*)/.exec(cookieOf(res))![1];

test("the right password signs in with a locked-down cookie", async () => {
  const { id } = await signIn();
  const res = await post({ email: " BOSS@example.com ", password: "correct horse" });
  expect(res.status).toBe(200);
  expect(cookieOf(res)).toMatch(/HttpOnly/);
  expect(cookieOf(res)).toMatch(/SameSite=Lax/);
  expect(cookieOf(res)).not.toMatch(/Secure/);
  expect(String((await staffFromToken(tokenOf(res)))!._id)).toBe(id);
  expect((await StaffUser.findOne())!.lastLoginAt).toBeInstanceOf(Date);
  vi.stubEnv("NODE_ENV", "production");
  expect(cookieOf(await post({ email: "boss@example.com", password: "correct horse" }))).toMatch(/Secure/);
});

test("wrong password and unknown email get the same answer", async () => {
  await signIn();
  const a = await post({ email: "boss@example.com", password: "wrong" });
  const b = await post({ email: "nobody@example.com", password: "wrong" });
  expect([a.status, b.status]).toEqual([401, 401]);
  expect(await a.json()).toEqual(await b.json());
  expect((await post({ email: { $ne: null }, password: "x" })).status).toBe(401);
});

test("the 11th try for one email is blocked, even from new addresses", async () => {
  await signIn();
  for (let i = 0; i < 10; i++) await post({ email: "boss@example.com", password: "wrong" }, `3.3.3.${i}`);
  expect((await post({ email: "boss@example.com", password: "correct horse" }, "4.4.4.4")).status).toBe(429);
});

test("every admin route refuses visitors who aren't signed in", async () => {
  vi.stubEnv("SESSION_SECRET", "test-secret-that-is-long-enough-for-hs256");
  const routes = { members, removeMember, welcome, visits, logVisit, exportFile, a: staffApi.GET, b: staffApi.POST, c: staffApi.PATCH, d: staffApi.DELETE };
  for (const [name, route] of Object.entries(routes)) {
    for (const cookie of ["", "crobar_staff=junk", "crobar_staff=eyJhbGciOiJub25lIn0.eyJzdWIiOiJ4In0."]) {
      expect((await route(new Request("http://localhost/x", { method: "POST", headers: { cookie }, body: "{}" }))).status, name).toBe(401);
    }
  }
});

test("signing out clears the cookie", async () => {
  expect(cookieOf(await logout())).toMatch(/crobar_staff=;.*Max-Age=0/);
});

test("any staff member can add another, who can then sign in", async () => {
  const { req } = await signIn();
  const res = await staffApi.POST(req("staff", "POST", { name: "Tunde", email: "Tunde@example.com", password: "ten letters" }));
  expect(res.status).toBe(200);
  const in2 = await post({ email: "tunde@example.com", password: "ten letters" });
  expect(in2.status).toBe(200);
  const list = await (await staffApi.GET(req("staff"))).json();
  expect(list.staff.map((s: { email: string }) => s.email).sort()).toEqual(["boss@example.com", "tunde@example.com"]);
  expect(JSON.stringify(list)).not.toMatch(/passwordHash|\$2/);
});

test("short passwords and duplicate emails are refused", async () => {
  const { req } = await signIn();
  expect((await staffApi.POST(req("staff", "POST", { name: "T", email: "t@example.com", password: "short" }))).status).toBe(400);
  const dup = await staffApi.POST(req("staff", "POST", { name: "B", email: "boss@example.com", password: "ten letters" }));
  expect(dup.status).toBe(400);
  expect((await dup.json()).error).toMatch(/already/);
});

test("removing someone signs them out at once; they can be added back", async () => {
  const { req } = await signIn();
  const other = await signIn("tunde@example.com");
  expect((await staffApi.DELETE(req(`staff?id=${other.id}`, "DELETE"))).status).toBe(200);
  expect(await staffFromToken(other.token)).toBeNull();
  expect((await post({ email: "tunde@example.com", password: "correct horse" })).status).toBe(401);
  expect((await staffApi.POST(req("staff", "POST", { name: "Tunde", email: "tunde@example.com", password: "brand new pass" }))).status).toBe(200);
  expect((await post({ email: "tunde@example.com", password: "brand new pass" })).status).toBe(200);
});

test("you can't remove yourself, so nobody gets locked out", async () => {
  const { req, id, token } = await signIn();
  expect((await staffApi.DELETE(req(`staff?id=${id}`, "DELETE"))).status).toBe(400);
  expect(await staffFromToken(token)).not.toBeNull();
});

test("a new password signs that person out everywhere, but keeps you signed in if it's yours", async () => {
  const { req, id, token } = await signIn();
  const other = await signIn("tunde@example.com");
  await staffApi.PATCH(req("staff", "PATCH", { id: other.id, password: "brand new pass" }));
  expect(await staffFromToken(other.token)).toBeNull();
  const res = await staffApi.PATCH(req("staff", "PATCH", { id, password: "brand new pass" }));
  expect(await staffFromToken(token)).toBeNull();
  expect(await staffFromToken(tokenOf(res))).not.toBeNull();
});

test("no SESSION_SECRET: nobody gets in", async () => {
  const { token } = await signIn();
  vi.stubEnv("SESSION_SECRET", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(await staffFromToken(token)).toBeNull();
  expect((await post({ email: "boss@example.com", password: "correct horse" })).status).toBe(500);
});
