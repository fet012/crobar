import { afterEach, expect, test, vi } from "vitest";
import * as unsubscribeRoute from "@/app/api/unsubscribe/route";
import { POST as savePrefs } from "@/app/api/preferences/route";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { loadPreferences } from "@/lib/preferences";
import { memberToken, verifyMemberToken } from "@/lib/unsubscribe";
import { Member, Team } from "@/models";
import { joinBody, useTestDb } from "./testDb";

useTestDb("preferences");
afterEach(() => vi.unstubAllEnvs());

const setup = async (over: Record<string, unknown> = {}) => {
  const joined = await joinMember(joinSchema.parse(joinBody(over)));
  const m = (await Member.findOne())!;
  return { joined, id: String(m._id), t: memberToken(m._id) };
};
const oneClick = (t: string) =>
  unsubscribeRoute.POST(
    new Request(`http://localhost/api/unsubscribe?t=${encodeURIComponent(t)}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    }),
  );
const save = (body: unknown) => savePrefs(new Request("http://localhost/api/preferences", { method: "POST", body: JSON.stringify(body) }));

test("tokens: round trip, tampering and junk", async () => {
  const { id, t } = await setup();
  expect(verifyMemberToken(t)).toBe(id);
  expect(verifyMemberToken(t.replace(/^./, (c) => (c === "a" ? "b" : "a")))).toBeNull();
  expect(verifyMemberToken(t.slice(0, -1))).toBeNull();
  for (const junk of [null, undefined, "", "x", "é.é", 5]) expect(verifyMemberToken(junk)).toBeNull();
  vi.stubEnv("UNSUBSCRIBE_SECRET", "another");
  expect(verifyMemberToken(t)).toBeNull();
});

test("the link never contains the email address", async () => {
  const { t } = await setup();
  expect(Buffer.from(t.split(".")[0], "base64url").toString()).not.toContain("ade@");
  expect(t).not.toContain("ade");
});

test("one-click unsubscribes from everything, and twice is fine", async () => {
  const { t } = await setup({ marketing: true });
  expect((await oneClick(t)).status).toBe(200);
  expect((await oneClick(t)).status).toBe(200);
  const m = (await Member.findOne())!;
  expect(m).toMatchObject({ emailOptOut: true });
  expect(m.prefs).toMatchObject({ matchday: false, nights: false });
  expect(m.unsubscribedAt).toBeInstanceOf(Date);
});

test("link scanners can't unsubscribe anyone: no GET", () => {
  expect("GET" in unsubscribeRoute).toBe(false);
});

test("a bad token changes nothing", async () => {
  await setup({ marketing: true });
  expect((await oneClick("bad")).status).toBe(400);
  expect((await save({ t: "bad", matchday: false, nights: false })).status).toBe(400);
  expect((await Member.findOne())!.prefs?.matchday).toBe(true);
});

test("the page data hides the email address", async () => {
  const { t } = await setup();
  expect(await loadPreferences(t)).toMatchObject({ email: "a***@example.com", teamSlug: "arsenal", matchday: false, nights: false });
  expect(await loadPreferences("bad")).toBeNull();
});

test("turning emails on records fresh consent and ends an unsubscribe", async () => {
  const { t } = await setup();
  await oneClick(t);
  expect((await save({ t, matchday: true, nights: true, teamSlug: "chelsea" })).status).toBe(200);
  const m = (await Member.findOne())!;
  expect(m).toMatchObject({ emailOptOut: false });
  expect(m.unsubscribedAt).toBeUndefined();
  expect(m.prefs).toMatchObject({ matchday: true, nights: true });
  expect(m.consent?.marketingAt).toBeInstanceOf(Date);
  expect(m.consent?.marketingVersion).toContain("prefs");
  expect(m.teamId).toEqual((await Team.findOne({ slug: "chelsea" }))!._id);
});

test("changing only the team doesn't touch consent or an unsubscribe", async () => {
  const { t } = await setup();
  await oneClick(t);
  await save({ t, matchday: false, nights: false, teamSlug: "chelsea" });
  const m = (await Member.findOne())!;
  expect(m.emailOptOut).toBe(true);
  expect(m.consent?.marketingAt).toBeUndefined();
});

test("junk preferences are refused", async () => {
  const { t } = await setup();
  expect((await save({ t, matchday: "yes", nights: false })).status).toBe(400);
  expect((await save({ t, matchday: true, nights: false, teamSlug: "nope" })).status).toBe(400);
});

test("only a brand-new member gets a preferences link on screen, never someone typing a known email", async () => {
  const { joined, id } = await setup();
  expect(verifyMemberToken(new URL(joined.preferencesPath!, "http://x").searchParams.get("t"))).toBe(id);
  expect((await joinMember(joinSchema.parse(joinBody()))).preferencesPath).toBeNull();
});
