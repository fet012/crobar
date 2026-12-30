import { afterEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/join/route";
import { listMembers, memberFilters } from "@/lib/admin/members";
import { checkIn } from "@/lib/checkIn";
import { fieldErrors, joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { Draw, DrawEntry, Member, Settings } from "@/models";
import { fakeResend, joinBody, useTestDb } from "./testDb";

useTestDb("join_types");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const home = { from: "home", shirtName: undefined, shirtNumber: undefined };
const join = (over: Record<string, unknown> = {}, deviceToken?: string) => joinMember(joinSchema.parse(joinBody(over)), { deviceToken });
const openDraw = async () => {
  await Settings.create({ key: "global", drawEnabled: true });
  await Draw.create({ name: "D", opensAt: new Date(Date.now() - 864e5), endsAt: new Date(Date.now() + 864e5), status: "open", rulesVersion: "v1" });
};

test("the normal link gives match-day alerts only: no jersey, code or draw", async () => {
  await openDraw();
  const sent = fakeResend();
  expect(await join(home)).toMatchObject({ code: null, draw: null, matchdayEmails: true, welcomeEmail: "sent" });
  const m = (await Member.findOne().lean())!;
  expect(m.shirt?.name).toBeUndefined();
  expect(m.code).toBeUndefined();
  expect(m.prefs?.matchday).toBe(true);
  expect(await DrawEntry.countDocuments()).toBe(0);
  expect(sent[0].body.text).toContain("We’ll give you a shout when Arsenal play.");
  expect(sent[0].body.text).not.toMatch(/shirt|jersey|code/i);
});

test("the server ignores a jersey sent from the normal link", async () => {
  await openDraw();
  expect(await join({ from: "home" })).toMatchObject({ code: null, draw: null });
  expect((await Member.findOne().lean())!.shirt?.name).toBeUndefined();
});

test("the normal link needs the alerts box; the QR link needs a jersey but not the box", () => {
  const errors = (over: Record<string, unknown>) => {
    const r = joinSchema.safeParse(joinBody(over));
    return r.success ? [] : Object.keys(fieldErrors(r.error));
  };
  expect(errors({ ...home, marketing: false })).toEqual(["marketing"]);
  expect(errors(home)).toEqual([]);
  expect(errors({ shirtName: undefined, shirtNumber: undefined })).toEqual(["shirtName", "shirtNumber"]);
  expect(errors({})).toEqual([]);
});

test("the Wi-Fi password isn't sent to someone joining from home", async () => {
  vi.stubEnv("WIFI_NAME", "Crobar Guest");
  vi.stubEnv("WIFI_PASSWORD", "secret");
  const post = async (body: unknown) => (await POST(new Request("http://localhost/api/join", { method: "POST", body: JSON.stringify(body) }))).json();
  expect((await post(joinBody(home))).wifi).toBeNull();
  expect((await post(joinBody({ email: "b@example.com", phone: "08099999999" }))).wifi).toMatchObject({ password: "secret" });
});

test("joined from home, then came to Crobar: offered the jersey, then gets the code, the draw and a new email", async () => {
  await openDraw();
  const sent = fakeResend();
  const { deviceToken } = await join(home);
  expect(await checkIn(deviceToken)).toMatchObject({ visit: "logged", jersey: false });
  // On another phone, too: the code comes from the shirt just typed.
  const r = await join();
  expect(r).toMatchObject({ returning: true, code: "ADE-9", welcomeEmail: "sent" });
  expect(r.draw).not.toBeNull();
  expect(sent).toHaveLength(2);
  expect(sent[1].body.text).toContain("Your Crobar code: ADE-9");
  expect(await checkIn(deviceToken)).toMatchObject({ jersey: true });
  expect(await Member.countDocuments()).toBe(1);
  expect((await Member.findOne())!.shirt?.status).toBe("pending");
});

test("using the normal link later never removes a jersey", async () => {
  const { deviceToken } = await join();
  expect((await join({ ...home, teamSlug: "chelsea" }, deviceToken)).code).toBeNull();
  expect(await Member.findOne().lean()).toMatchObject({ code: "ADE-9", shirt: { name: "ADE", number: 9 } });
});

test("staff see who has no jersey", async () => {
  await join(home);
  const { rows } = await listMembers(memberFilters.parse({}));
  expect(rows[0]).toMatchObject({ shirt: null, code: "" });
  expect((await listMembers(memberFilters.parse({ shirt: "pending" }))).total).toBe(0);
});
