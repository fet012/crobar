import { afterEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/join/route";
import { Member, Team } from "@/models";
import { joinBody, useTestDb } from "./testDb";

useTestDb("join_route");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const post = (body: unknown, ip = "41.58.1.2") =>
  POST(
    new Request("http://localhost/api/join", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

test("joins and returns the token and Wi-Fi, never cached", async () => {
  vi.stubEnv("WIFI_NAME", "Crobar Guest");
  vi.stubEnv("WIFI_PASSWORD", "secret");
  const res = await post(joinBody());
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ returning: false, firstName: "Ade", wifi: { name: "Crobar Guest", password: "secret" } });
});

test("missing Wi-Fi settings don't break joining", async () => {
  vi.stubEnv("WIFI_NAME", "");
  vi.stubEnv("WIFI_PASSWORD", "");
  const res = await post(joinBody());
  expect(res.status).toBe(200);
  expect((await res.json()).wifi).toBeNull();
});

test("a bad phone comes back as a field error and saves nothing", async () => {
  const res = await post(joinBody({ phone: "12345" }));
  expect(res.status).toBe(400);
  expect((await res.json()).fields.phone).toMatch(/doesn’t look right/);
  expect(await Member.countDocuments()).toBe(0);
});

test("under 18 is refused by the server too", async () => {
  expect((await (await post(joinBody({ age18: false }))).json()).fields.age18).toBeTruthy();
});

test("a team switched off in admin is a field error", async () => {
  await Team.updateOne({ slug: "arsenal" }, { $set: { active: false } });
  const res = await post(joinBody());
  await Team.updateOne({ slug: "arsenal" }, { $set: { active: true } });
  expect(res.status).toBe(400);
  expect((await res.json()).fields.teamSlug).toBe("Pick your team.");
});

test.each(["not json", "null", JSON.stringify({ a: "x".repeat(20_000) })])("rejects a junk body", async (body) => {
  expect((await post(body)).status).toBe(400);
});

test("the 31st request in 10 minutes from one network gets 429", async () => {
  const statuses = [];
  for (let i = 0; i < 31; i++) statuses.push((await post({}, "9.9.9.9")).status);
  expect(statuses.slice(0, 30).every((s) => s === 400)).toBe(true);
  expect(statuses[30]).toBe(429);
  const res = await post(joinBody(), "9.9.9.9");
  expect((await res.json()).error).toMatch(/Lots of people joining/);
  expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
});

test("a database failure gives a friendly 500 and logs no personal data", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(Member, "create").mockRejectedValue(new Error("dup key: ade@example.com"));
  const res = await post(joinBody());
  expect(res.status).toBe(500);
  expect((await res.json()).error).toBe("Something went wrong on our side. Tap Join again.");
  expect(JSON.stringify(log.mock.calls)).not.toContain("ade@example.com");
});

test("someone else's email: a refusal that gives nothing away", async () => {
  await post(joinBody());
  const res = await post(joinBody({ fullName: "Eve X", phone: "08099999999" }));
  expect(res.status).toBe(409);
  const body = await res.json();
  expect(Object.keys(body)).toEqual(["error"]);
  expect(body.error).toMatch(/Joined before\? Use the same email and phone number/);
  expect(JSON.stringify(body)).not.toMatch(/ade|bello|803/i);
});
