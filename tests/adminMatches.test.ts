import { afterEach, expect, test, vi } from "vitest";
import { GET, PATCH, POST, PUT } from "@/app/api/admin/matches/route";
import { POST as sync } from "@/app/api/admin/matches/sync/route";
import type { MatchesResponse } from "@/lib/admin/matches";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { lagosDate } from "@/lib/lagos";
import { CronRun, Fixture, Member, Team } from "@/models";
import { joinBody, signIn, useTestDb } from "./testDb";

useTestDb("admin_matches");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const day = (ahead: number) => lagosDate(new Date(Date.now() + ahead * 864e5));
const form = (over: Record<string, unknown> = {}) => ({
  home: "Arsenal", away: "Chelsea", competition: "FA Cup", date: day(5), time: "18:30", showing: true, ...over,
});
type Req = Awaited<ReturnType<typeof signIn>>["req"];
const list = async (req: Req): Promise<MatchesResponse> => (await GET(req("matches"))).json();
const feed = (over: Record<string, unknown> = {}) =>
  Fixture.create({
    source: "feed", externalId: "fd:1", competition: { code: "PL", name: "Premier League" },
    homeName: "Arsenal", awayName: "Chelsea", kickoffAt: new Date(`${day(5)}T17:30:00Z`), ...over,
  });

test("only signed-in staff", async () => {
  const anon = () => new Request("http://localhost/api/admin/matches", { method: "POST", body: "{}" });
  expect((await GET(new Request("http://localhost/api/admin/matches"))).status).toBe(401);
  for (const h of [POST, PATCH, PUT, sync]) expect((await h(anon())).status).toBe(401);
});

test("a match added by hand: Lagos time, teams recognised by name or nickname, members counted", async () => {
  const { req, id } = await signIn();
  await joinMember(joinSchema.parse(joinBody({ marketing: true })));
  await joinMember(joinSchema.parse(joinBody({ email: "b@example.com", phone: "08099999999", teamSlug: "manchester-united", marketing: true })));
  await joinMember(joinSchema.parse(joinBody({ email: "c@example.com", phone: "08088888888" }))); // no emails wanted
  await joinMember(joinSchema.parse(joinBody({ email: "d@example.com", phone: "08077777777", marketing: true })));
  await Member.updateOne({ email: "d@example.com" }, { $set: { emailOptOut: true } });

  expect((await POST(req("matches", "POST", form({ away: " man utd " })))).status).toBe(200);
  const f = (await Fixture.findOne())!;
  expect(f.kickoffAt.toISOString()).toBe(`${day(5)}T17:30:00.000Z`);
  expect(f).toMatchObject({ source: "manual", awayName: "Man United", showing: true, lagosDate: day(5) });
  expect(String(f.createdBy)).toBe(id);
  const { rows } = await list(req);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ source: "manual", toEmail: 2, home: { code: "ARS" }, away: { code: "MUN" } });

  // A side that isn't on our list is kept as typed.
  await POST(req("matches", "POST", form({ home: "Nigeria", away: "Ghana", date: day(6) })));
  expect((await list(req)).rows[1]).toMatchObject({ toEmail: 0, home: { shortName: "Nigeria", code: "" } });
});

test("bad matches are refused with a clear message", async () => {
  const { req } = await signIn();
  const err = async (over: Record<string, unknown>) => {
    const r = await POST(req("matches", "POST", form(over)));
    expect(r.status).toBe(400);
    return (await r.json()).error as string;
  };
  expect(await err({ date: day(-1) })).toMatch(/already passed/);
  expect(await err({ away: "arsenal fc" })).toMatch(/two different teams/);
  expect(await err({ home: " " })).toMatch(/home/i);
  expect(await err({ away: "<script>" })).toBeTruthy();
  expect(await err({ date: "2027-02-31" })).toMatch(/date/i);
  expect(await err({ time: "25:00" })).toMatch(/time/i);
  expect(await Fixture.countDocuments()).toBe(0);
});

test("adding one the feed already has replaces it; a second by hand gets a warning; cancelling brings the feed's back", async () => {
  const { req } = await signIn();
  const ids = await Team.find({ slug: { $in: ["arsenal", "chelsea"] } }).sort({ slug: 1 });
  await feed({ homeTeamId: ids[0]._id, awayTeamId: ids[1]._id });
  expect((await (await POST(req("matches", "POST", form()))).json()).note).toMatch(/replaces/);
  let rows = (await list(req)).rows;
  expect(rows.map((r) => r.source)).toEqual(["manual"]);

  expect((await (await POST(req("matches", "POST", form({ time: "20:00" })))).json()).note).toMatch(/already/);
  rows = (await list(req)).rows;
  expect(rows).toHaveLength(2);
  for (const r of rows) expect((await PATCH(req("matches", "PATCH", { id: r.id, cancelled: true }))).status).toBe(200);
  rows = (await list(req)).rows;
  expect(rows.map((r) => [r.source, r.status]).sort()).toEqual([["feed", "scheduled"], ["manual", "cancelled"], ["manual", "cancelled"]]);
});

test("big-screen switch works on any match; only hand-added ones can be edited or cancelled", async () => {
  const { req } = await signIn();
  const f = await feed();
  expect((await PATCH(req("matches", "PATCH", { id: f._id, showing: true }))).status).toBe(200);
  expect((await Fixture.findById(f._id))!.showing).toBe(true);
  expect((await PATCH(req("matches", "PATCH", { id: f._id, cancelled: true }))).status).toBe(404);
  expect((await PUT(req("matches", "PUT", { id: f._id, ...form() }))).status).toBe(404);
  expect((await Fixture.findById(f._id))!.status).toBe("scheduled");

  await POST(req("matches", "POST", form({ home: "Nigeria", away: "Ghana" })));
  const m = (await Fixture.findOne({ source: "manual" }))!;
  expect((await PUT(req("matches", "PUT", { id: m._id, ...form({ home: "Nigeria", away: "Ghana", time: "20:00" }) }))).status).toBe(200);
  const after = (await Fixture.findById(m._id))!;
  expect(after.kickoffAt.toISOString()).toBe(`${day(5)}T19:00:00.000Z`);
  expect(after.kickoffHistory).toHaveLength(1);
});

test("the list starts today and hides yesterday", async () => {
  const { req } = await signIn();
  await feed({ kickoffAt: new Date(`${day(-1)}T17:30:00Z`) });
  await feed({ externalId: "fd:2", kickoffAt: new Date(`${day(0)}T00:30:00Z`) });
  expect((await list(req)).rows.map((r) => r.date)).toEqual([day(0)]);
});

test("Sync now: runs, is recorded, explains a failure, and can't be hammered", async () => {
  const { req } = await signIn();
  vi.stubEnv("FOOTBALL_DATA_TOKEN", "t");
  vi.stubGlobal("fetch", async () => Response.json({ matches: [] }));
  expect((await list(req)).lastSync).toBeNull();
  expect((await sync(req("matches/sync", "POST"))).status).toBe(200);
  expect((await list(req)).lastSync).toMatchObject({ ok: true });
  vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
  const bad = await sync(req("matches/sync", "POST"));
  expect(bad.status).toBe(502);
  expect((await bad.json()).error).toMatch(/fixture service/i);
  expect((await list(req)).lastSync).toMatchObject({ ok: false });
  expect((await sync(req("matches/sync", "POST"))).status).toBe(429);
  expect(await CronRun.countDocuments()).toBe(2);
});
