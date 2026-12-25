import { afterEach, expect, test, vi } from "vitest";
import { POST as checkin } from "@/app/api/checkin/route";
import { POST as wifi } from "@/app/api/wifi/route";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { newDeviceToken } from "@/lib/tokens";
import { Member, Visit } from "@/models";
import { joinBody, useTestDb } from "./testDb";

useTestDb("member_routes");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const joinFromHome = async () => (await joinMember(joinSchema.parse(joinBody({ from: "home" })))).deviceToken;
const req = (body: unknown) =>
  new Request("http://localhost/api", { method: "POST", headers: { "x-forwarded-for": "1.1.1.1" }, body: JSON.stringify(body) });

test("check-in greets a known device, never cached", async () => {
  const res = await checkin(req({ token: await joinFromHome() }));
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toMatchObject({ firstName: "Ade", visit: "logged", visitCount: 1 });
});

test.each([["check-in", checkin], ["Wi-Fi", wifi]])("%s: unknown token is 401, junk body too", async (_, post) => {
  expect((await post(req({ token: newDeviceToken() }))).status).toBe(401);
  expect((await post(req(null))).status).toBe(401);
});

test("Wi-Fi details go to members and don't log a visit", async () => {
  vi.stubEnv("WIFI_NAME", "Crobar Guest");
  vi.stubEnv("WIFI_PASSWORD", "secret");
  const res = await wifi(req({ token: await joinFromHome() }));
  expect(await res.json()).toEqual({ wifi: { name: "Crobar Guest", password: "secret" } });
  expect(await Visit.countDocuments()).toBe(0);
});

test("a full bar on one Wi-Fi network isn't locked out", async () => {
  const token = await joinFromHome();
  for (let i = 0; i < 10; i++) {
    const rs = await Promise.all(Array.from({ length: 15 }, () => checkin(req({ token }))));
    expect(rs.every((r) => r.status === 200)).toBe(true);
  }
});

test("a database failure is a 500, not a 401 (the phone must keep its token)", async () => {
  const token = await joinFromHome();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(Member, "findOneAndUpdate").mockImplementation(() => {
    throw new Error("down");
  });
  expect((await checkin(req({ token }))).status).toBe(500);
});
