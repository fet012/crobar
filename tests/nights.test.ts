import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DELETE, GET, PATCH, POST, PUT } from "@/app/api/admin/nights/route";
import { GET as cron } from "@/app/api/cron/nights/route";
import { POST as myTeam } from "@/app/api/my-team/route";
import { GET as photoRoute } from "@/app/api/nights/[id]/photo/route";
import type { NightsResponse } from "@/lib/admin/nights";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { nightDates } from "@/lib/nights";
import { sendNightsEmails } from "@/lib/nightsJob";
import { getWhatsOn } from "@/lib/whatsOn";
import { CronRun, EmailSend, Fixture, Member, Night, Team, Visit } from "@/models";
import { fakeResend, joinBody, setBusiness, signIn, useTestDb } from "./testDb";

useTestDb("nights");
const at = (iso: string) => vi.setSystemTime(new Date(iso));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-04T09:30:00Z"); // Monday, 10:30 in Lagos
  setBusiness();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const teamId = async (slug: string) => (await Team.findOne({ slug }))!._id;
const match = async (over: Record<string, unknown> = {}) =>
  Fixture.create({
    source: "manual", competition: { name: "Premier League" }, homeTeamId: await teamId("arsenal"), awayTeamId: await teamId("chelsea"),
    homeName: "Arsenal", awayName: "Chelsea", kickoffAt: new Date("2027-01-06T19:00:00Z"), showing: true, ...over,
  });
const night = (over: Record<string, unknown> = {}) =>
  Night.create({ title: "Quiz", startTime: "19:00", ...(over.date ? {} : { weekday: 3 }), ...over });
let n = 0;
const member = async (over: Record<string, unknown> = {}, teamSlug = "arsenal") => {
  const i = ++n;
  const email = `m${i}@example.com`;
  await joinMember(joinSchema.parse(joinBody({ email, phone: `0803${1000000 + i}`, teamSlug, marketing: true, from: "home" })));
  await Member.collection.updateOne({ email }, { $set: { createdAt: new Date("2026-12-20T12:00:00Z"), "prefs.nights": true, "prefs.matchday": false, ...over } });
  const m = (await Member.findOne({ email }))!;
  await EmailSend.deleteMany({ memberId: m._id });
  return m;
};
const run = (o = {}) => sendNightsEmails({ paceMs: 0, ...o });

// ---- Dates and the page ----

test("a weekly Night is on its own weekday; a quiet-day one skips match days", () => {
  const none = new Set<string>();
  expect(nightDates({ weekday: 3, quietDayOnly: false }, "2027-01-04", 14, none)).toEqual(["2027-01-06", "2027-01-13"]);
  expect(nightDates({ weekday: 3, quietDayOnly: true }, "2027-01-04", 14, new Set(["2027-01-06"]))).toEqual(["2027-01-13"]);
  expect(nightDates({ weekday: 3, quietDayOnly: false }, "2027-01-04", 14, new Set(["2027-01-06"]))).toHaveLength(2);
  expect(nightDates({ weekday: 0, quietDayOnly: false }, "2027-01-04", 7, none)).toEqual(["2027-01-10"]);
  expect(nightDates({ date: "2027-01-17", quietDayOnly: false }, "2027-01-04", 14, none)).toEqual(["2027-01-17"]);
  expect(nightDates({ date: "2027-01-18", quietDayOnly: false }, "2027-01-04", 14, none)).toEqual([]);
});

test("empty: no matches, no Nights", async () => {
  expect(await getWhatsOn()).toEqual({ today: "2027-01-04", matches: [], nights: [] });
});

test("the page lists matches for 14 days that are on at a known time, and says which are on screen", async () => {
  await match();
  await match({ kickoffAt: new Date("2027-01-04T08:00:00Z"), awayTeamId: null, awayName: "Fulham", showing: false }); // under way
  await match({ kickoffAt: new Date("2027-01-04T07:00:00Z") }); // over
  await match({ kickoffAt: new Date("2027-01-17T22:30:00Z") }); // last day
  await match({ kickoffAt: new Date("2027-01-17T23:30:00Z") }); // the 18th in Lagos
  for (const off of [{ status: "postponed" }, { status: "cancelled" }, { suppressed: true }, { timeTbc: true }]) await match(off);
  const { matches } = await getWhatsOn();
  expect(matches.map((m) => [m.date, m.showing, m.teams])).toEqual([
    ["2027-01-04", false, ["arsenal"]],
    ["2027-01-06", true, ["arsenal", "chelsea"]],
    ["2027-01-17", true, ["arsenal", "chelsea"]],
  ]);
});

test("Nights: soonest first, hidden and past ones left out, quiet-day ones make way for the big screen", async () => {
  await night({ title: "Weekly" });
  await night({ title: "Tonight", date: "2027-01-04", startTime: "09:00" });
  await night({ title: "Past", date: "2027-01-03" });
  await night({ title: "Hidden", active: false });
  await night({ title: "Quiet", quietDayOnly: true });
  const titles = async () => (await getWhatsOn()).nights.map((x) => `${x.title} ${x.dates.map((d) => d.slice(8)).join("+")}`).sort();
  expect((await getWhatsOn()).nights[0].title).toBe("Tonight");
  const f = await match({ showing: false });
  expect(await titles()).toEqual(["Quiet 06+13", "Tonight 04", "Weekly 06+13"]);
  for (const change of [{ showing: true }, { timeTbc: true }, { status: "finished" }]) {
    await Fixture.updateOne({ _id: f._id }, { $set: change });
    expect(await titles()).toContain("Quiet 13");
  }
  await Fixture.updateOne({ _id: f._id }, { $set: { status: "postponed" } });
  expect(await titles()).toContain("Quiet 06+13");
});

test("My team: this device's team only, no personal data, no visit; unknown devices get 401", async () => {
  const joined = (await joinMember(joinSchema.parse(joinBody({ from: "home" })))) as { deviceToken: string };
  const post = (token: unknown) => myTeam(new Request("http://localhost/api/my-team", { method: "POST", body: JSON.stringify({ token }) }));
  const res = await post(joined.deviceToken);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ team: { slug: "arsenal", shortName: "Arsenal" } });
  expect((await post("nope")).status).toBe(401);
  expect(await Visit.countDocuments()).toBe(0);
});

// ---- The Monday email ----

test("goes to members who asked for Nights, once, however often it runs", async () => {
  const m = await member();
  await member({ "prefs.nights": false });
  await member({ emailOptOut: true });
  await night({ description: "Teams of <4>" });
  const sent = fakeResend();
  expect(await run()).toMatchObject({ nights: 1, sent: 1 });
  await Promise.all([run(), run()]);
  at("2027-01-04T15:00:00Z");
  await run();
  expect(sent).toHaveLength(1);
  const { body } = sent[0];
  expect(body).toMatchObject({ to: m.email, subject: "This week at Crobar" });
  expect(body.text).toContain("Quiz, Wed 6 Jan, 7pm");
  expect(body.text).toContain("/whats-on");
  expect(body.text).toContain("Test Bar Ltd, 1 Test Street, Lagos");
  expect(body.html).toContain("Teams of &lt;4&gt;");
  expect(body.headers["List-Unsubscribe"]).toBeTruthy();
  expect((await EmailSend.findOne())!.dedupeKey).toBe(`nights:${m._id}:2027-01-04`);
  // Next Monday it goes out again.
  at("2027-01-11T09:00:00Z");
  await run();
  expect(sent).toHaveLength(2);
});

test("nothing is sent in a week without Nights", async () => {
  await member();
  await night({ date: "2027-01-11" }); // next week
  await night({ active: false });
  await night({ quietDayOnly: true });
  await match();
  const sent = fakeResend();
  expect(await run()).toMatchObject({ nights: 0, sent: 0 });
  expect(sent).toHaveLength(0);
  expect(await EmailSend.countDocuments()).toBe(0);
});

test("only on Mondays from 10am to 8pm in Lagos", async () => {
  await member();
  await night();
  const sent = fakeResend();
  for (const t of ["2027-01-03T12:00:00Z", "2027-01-04T08:59:00Z", "2027-01-04T19:00:00Z", "2027-01-05T10:00:00Z"]) {
    at(t);
    await run();
  }
  expect(sent).toHaveLength(0);
  at("2027-01-04T09:00:00Z");
  await run();
  expect(sent).toHaveLength(1);
});

test("a match-day email wins: no second email that day, and none that would block one due later", async () => {
  await night();
  const fan = await member({ "prefs.matchday": true });
  const other = await member({}, "sevilla");
  // Kicks off at 10am on Tuesday, so its email goes out at 6pm today.
  const f = await match({ kickoffAt: new Date("2027-01-05T09:00:00Z") });
  const sent = fakeResend();
  await run();
  expect(sent.map((s) => s.body.to)).toEqual([other.email]);
  await Fixture.updateOne({ _id: f._id }, { $set: { showing: false } });
  await EmailSend.create({ memberId: fan._id, kind: "matchday", dedupeKey: "x", status: "sent", claimedAt: new Date("2027-01-04T08:00:00Z") });
  await run();
  expect(sent).toHaveLength(1);
});

test("at most three Nights, on days their team isn't playing if possible, in date order", async () => {
  for (const [title, weekday] of [["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5]] as const) await night({ title, weekday });
  await match({ showing: false }); // Arsenal play on Wednesday
  const [a, b] = [await member(), await member({}, "sevilla")];
  const sent = fakeResend();
  await run();
  const got = (to: string) => ["Tue", "Wed", "Thu", "Fri"].filter((t) => new RegExp(`${t}, (Tomorrow|${t})`).test(sent.find((s) => s.body.to === to)!.body.text));
  expect(got(a.email)).toEqual(["Tue", "Thu", "Fri"]);
  expect(got(b.email)).toEqual(["Tue", "Wed", "Thu"]);
});

test("failures are retried on later runs but not forever; a run has a limit", async () => {
  await member();
  await night();
  const bad = fakeResend(() => Response.json({ name: "validation_error", message: "no", statusCode: 422 }, { status: 422 }));
  for (let i = 0; i < 6; i++) await run();
  expect(bad).toHaveLength(4);
  await EmailSend.deleteMany({});
  await member();
  await member();
  const good = fakeResend();
  expect((await run({ limit: 2 })).stopped).toMatch(/limit/);
  await run({ limit: 2 });
  expect(good).toHaveLength(3);
});

test("blocked until the business details are in; the job needs its secret and is recorded", async () => {
  await member();
  await night();
  const sent = fakeResend();
  setBusiness(null, null);
  expect((await run()).blocked).toMatch(/business name/i);
  expect(sent).toHaveLength(0);
  setBusiness();
  vi.stubEnv("CRON_SECRET", "s3");
  const get = (auth: string) => cron(new Request("http://localhost/api/cron/nights", { headers: { authorization: auth } }));
  expect((await get("Bearer no")).status).toBe(401);
  expect((await get("Bearer s3")).status).toBe(200);
  expect(sent).toHaveLength(1);
  expect((await CronRun.findOne())!).toMatchObject({ job: "nights", ok: true });
});

// ---- Staff ----

const form = (over: Record<string, unknown> = {}) => ({ title: "Quiz night", description: "Teams of four.", weekday: 3, startTime: "19:00", quietDayOnly: true, ...over });
const jpeg = (fill = 1, size = 200) => `data:image/jpeg;base64,${Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size, fill)]).toString("base64")}`;

test("staff add, change, hide and delete a Night", async () => {
  const { req } = await signIn();
  const list = async (): Promise<NightsResponse> => (await GET(req("nights"))).json();
  await member();
  expect((await POST(req("nights", "POST", form()))).status).toBe(200);
  let { rows, subscribers } = await list();
  expect(subscribers).toBe(1);
  expect(rows).toMatchObject([{ title: "Quiz night", weekday: 3, date: null, next: "2027-01-06", active: true, quietDayOnly: true }]);
  const { id } = rows[0];

  // From weekly to one date: the weekday goes, and so does "quiet days only".
  expect((await PUT(req("nights", "PUT", { id, ...form({ weekday: undefined, date: "2027-02-20" }) }))).status).toBe(200);
  ({ rows } = await list());
  expect(rows).toMatchObject([{ weekday: null, date: "2027-02-20", next: "2027-02-20", quietDayOnly: false }]);

  expect((await PATCH(req("nights", "PATCH", { id, active: false }))).status).toBe(200);
  expect((await list()).rows[0].active).toBe(false);
  // Changing a hidden Night doesn't show it again.
  await PUT(req("nights", "PUT", { id, ...form() }));
  expect((await list()).rows[0]).toMatchObject({ active: false, weekday: 3, date: null });

  expect((await DELETE(req(`nights?id=${id}`, "DELETE"))).status).toBe(200);
  expect((await list()).rows).toEqual([]);
  expect((await DELETE(req(`nights?id=${id}`, "DELETE"))).status).toBe(404);
  expect((await PUT(req("nights", "PUT", { id, ...form() }))).status).toBe(404);
});

test("only signed-in staff; mistakes get a clear message", async () => {
  const anon = () => new Request("http://localhost/api/admin/nights", { method: "POST", body: "{}" });
  expect((await GET(new Request("http://localhost/api/admin/nights"))).status).toBe(401);
  for (const h of [POST, PUT, PATCH, DELETE]) expect((await h(anon())).status).toBe(401);

  const { req } = await signIn();
  const err = async (over: Record<string, unknown>) => {
    const r = await POST(req("nights", "POST", form(over)));
    expect(r.status).toBe(400);
    return (await r.json()).error as string;
  };
  expect(await err({ title: " " })).toMatch(/name/);
  expect(await err({ description: "x".repeat(201) })).toMatch(/200/);
  expect(await err({ date: "2027-02-20" })).toMatch(/date, or a day/); // both
  expect(await err({ weekday: undefined })).toMatch(/date, or a day/); // neither
  expect(await err({ weekday: undefined, date: "2027-02-31" })).toMatch(/date/);
  expect(await err({ weekday: undefined, date: "2027-01-03" })).toMatch(/passed/);
  expect(await err({ startTime: "" })).toMatch(/start time/);
  expect(await err({ photo: "data:image/svg+xml;base64,PHN2Zz4=" })).toMatch(/photo/);
  expect(await err({ photo: `data:image/jpeg;base64,${Buffer.from("<script>").toString("base64")}` })).toMatch(/photo/);
  expect(await err({ photo: jpeg(1, 600_001) })).toMatch(/photo/);
  expect(await Night.countDocuments()).toBe(0);
});

test("photos: kept when other things change, a new address when replaced, gone when removed", async () => {
  const { req } = await signIn();
  const image = async () => (await getWhatsOn()).nights[0].image;
  const fetchPhoto = async (id: string) => photoRoute(new Request("http://localhost/x"), { params: { id } });
  await POST(req("nights", "POST", form({ photo: jpeg(1, 550_000) })));
  const id = String((await Night.findOne())!._id);
  const first = await image();
  expect(first).toMatch(new RegExp(`^/api/nights/${id}/photo\\?v=`));
  const res = await fetchPhoto(id);
  expect(res.headers.get("Content-Type")).toBe("image/jpeg");
  expect((await res.arrayBuffer()).byteLength).toBe(550_004);

  await PUT(req("nights", "PUT", { id, ...form({ title: "New name" }) }));
  expect(await image()).toBe(first);
  await PUT(req("nights", "PUT", { id, ...form({ photo: jpeg(2) }) }));
  expect(await image()).not.toBe(first);
  await PUT(req("nights", "PUT", { id, ...form({ photo: null }) }));
  expect(await image()).toBeNull();
  expect((await fetchPhoto(id)).status).toBe(404);
  expect((await fetchPhoto("nope")).status).toBe(404);
});
