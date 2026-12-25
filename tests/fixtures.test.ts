import { afterEach, expect, test, vi } from "vitest";
import { GET as cron } from "@/app/api/cron/fixtures/route";
import { fetchFixtures } from "@/lib/fixtures/feed";
import { nextMatch } from "@/lib/fixtures/next";
import { syncFixtures } from "@/lib/fixtures/sync";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { lagosDate } from "@/lib/lagos";
import { mainMatches, weekendOf } from "@/lib/mainMatches";
import { getWhatsOn, type WhatsOnMatch } from "@/lib/whatsOn";
import { CronRun, Fixture, Member, Team } from "@/models";
import { fakeResend, joinBody, useTestDb } from "./testDb";

useTestDb("fixtures");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const HOUR = 36e5;
const NOW = new Date("2027-01-04T10:00:00Z");
const team = (id: number, name: string) => ({ id, name, shortName: name, tla: name.slice(0, 3).toUpperCase() });
const ARS = team(57, "Arsenal FC");
const CHE = team(61, "Chelsea FC");
const FUL = team(63, "Fulham FC");
const raw = (over: Record<string, unknown> = {}) => ({
  id: 1,
  utcDate: "2027-01-09T17:30:00Z",
  status: "TIMED",
  competition: { code: "PL", name: "Premier League" },
  homeTeam: ARS,
  awayTeam: CHE,
  ...over,
});

/** Pretend to be football-data.org. `byId` answers look-ups of single matches. */
function fakeFeed(matches: unknown[], byId: unknown[] = [], status = 200) {
  vi.stubEnv("FOOTBALL_DATA_TOKEN", "fd-secret-token");
  const calls: URL[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const u = new URL(String(url));
    calls.push(u);
    expect(new Headers(init.headers).get("x-auth-token")).toBe("fd-secret-token");
    expect(init.cache).toBe("no-store");
    if (status !== 200) return Response.json({ message: "nope" }, { status });
    if (u.searchParams.has("ids")) return Response.json({ matches: byId });
    const [from, to] = [u.searchParams.get("dateFrom")!, u.searchParams.get("dateTo")!];
    return Response.json({
      matches: (matches as { utcDate: string }[]).filter((m) => m.utcDate.slice(0, 10) >= from && m.utcDate.slice(0, 10) < to),
    });
  });
  return calls;
}
const manual = (over: Record<string, unknown> = {}) =>
  Fixture.create({
    source: "manual",
    competition: { name: "Friendly" },
    homeName: "Arsenal",
    awayName: "Chelsea",
    kickoffAt: new Date("2027-01-09T19:00:00Z"),
    ...over,
  });

test("a sync covers 14 days in ranges the feed accepts, and keeps only matches with one of our teams", async () => {
  const calls = fakeFeed([
    raw(),
    raw({ id: 2, homeTeam: FUL, awayTeam: team(402, "Brentford FC") }),
    raw({ id: 3, utcDate: "2027-01-18T20:00:00Z", homeTeam: FUL, awayTeam: ARS }),
  ]);
  const r = await syncFixtures(NOW);
  expect(r).toMatchObject({ fetched: 3, kept: 2, created: 2, updated: 0, moved: 0 });
  for (const c of calls) {
    const days = (Date.parse(c.searchParams.get("dateTo")!) - Date.parse(c.searchParams.get("dateFrom")!)) / 864e5;
    expect(days).toBeLessThanOrEqual(10);
    expect(c.searchParams.get("competitions")).toBe("PL,PD,CL,ELC");
  }
  const f = (await Fixture.findOne({ externalId: "fd:1" }))!;
  const arsenal = (await Team.findOne({ slug: "arsenal" }))!;
  expect(String(f.homeTeamId)).toBe(String(arsenal._id));
  expect(arsenal.externalIds?.footballData).toBe(57);
  expect(f).toMatchObject({ homeName: "Arsenal", awayName: "Chelsea", lagosDate: "2027-01-09", showing: false, timeTbc: false });
  const away = (await Fixture.findOne({ externalId: "fd:3" }))!;
  expect(away).toMatchObject({ homeTeamId: null, homeName: "Fulham", homeCode: "FUL", awayName: "Arsenal" });
  const fulham = await nextMatch({ teamId: arsenal._id }, new Date("2027-01-10T00:00:00Z"));
  expect(fulham!.home).toEqual({ code: "FUL", shortName: "Fulham", color: null });
});

test("every team on our list is recognised from the feed's own name", async () => {
  await Team.updateMany({}, { $unset: { "externalIds.footballData": 1 } });
  const names: [number, string][] = [
    [57, "Arsenal FC"], [58, "Aston Villa FC"], [61, "Chelsea FC"], [62, "Everton FC"], [64, "Liverpool FC"],
    [65, "Manchester City FC"], [66, "Manchester United FC"], [67, "Newcastle United FC"], [73, "Tottenham Hotspur FC"],
    [563, "West Ham United FC"], [78, "Club Atlético de Madrid"], [81, "FC Barcelona"], [86, "Real Madrid CF"],
    [90, "Real Betis Balompié"], [559, "Sevilla FC"],
  ];
  fakeFeed(names.map(([id, n], i) => raw({ id: i + 1, homeTeam: team(id, n), awayTeam: FUL })));
  expect((await syncFixtures(NOW)).kept).toBe(15);
  expect(await Team.countDocuments({ "externalIds.footballData": { $type: "number" } })).toBe(15);
});

test("club names lose their FC and AFC; a missing code is fine", async () => {
  fakeFeed([
    raw({ homeTeam: team(1044, "AFC Bournemouth") }),
    raw({ id: 2, homeTeam: { id: 71, name: "Sunderland AFC", tla: null }, utcDate: "2027-01-12T20:00:00Z" }),
  ]);
  await syncFixtures(NOW);
  expect((await Fixture.find().sort({ kickoffAt: 1 })).map((f) => [f.homeName, f.homeCode ?? ""])).toEqual([["Bournemouth", "AFC"], ["Sunderland", ""]]);
});

test("syncing again changes nothing; a moved kick-off is updated and remembered; staff's choice stays", async () => {
  fakeFeed([raw()]);
  await syncFixtures(NOW);
  await Fixture.updateOne({}, { $set: { showing: true } });
  expect(await syncFixtures(NOW)).toMatchObject({ created: 0, updated: 0, moved: 0 });

  // 23:30 UTC is already the next day in Lagos.
  fakeFeed([raw({ utcDate: "2027-01-09T23:30:00Z" })]);
  expect(await syncFixtures(NOW)).toMatchObject({ created: 0, updated: 1, moved: 1 });
  const f = (await Fixture.findOne())!;
  expect(f.lagosDate).toBe("2027-01-10");
  expect(f.showing).toBe(true);
  expect(f.kickoffHistory).toHaveLength(1);
  expect(f.kickoffHistory[0].from!.toISOString()).toBe("2027-01-09T17:30:00.000Z");
});

test("two syncs at once store each match once", async () => {
  fakeFeed([raw(), raw({ id: 2, homeTeam: CHE, awayTeam: FUL })]);
  await Promise.all([syncFixtures(NOW), syncFixtures(NOW), syncFixtures(NOW)]);
  expect(await Fixture.countDocuments()).toBe(2);
});

test("postponed, cancelled and finished matches are marked; unconfirmed times are flagged", async () => {
  const of = async (status: string, time = "17:30") => {
    fakeFeed([raw({ status, utcDate: `2027-01-09T${time}:00Z` })]);
    await syncFixtures(NOW);
    const f = (await Fixture.findOne())!;
    return [f.status, f.timeTbc];
  };
  // The feed uses midnight for "no time yet". The Championship is "SCHEDULED" even with a real time.
  expect(await of("SCHEDULED", "00:00")).toEqual(["scheduled", true]);
  expect(await of("SCHEDULED")).toEqual(["scheduled", false]);
  expect(await of("TIMED")).toEqual(["scheduled", false]);
  expect(await of("IN_PLAY")).toEqual(["scheduled", false]);
  expect((await of("POSTPONED"))[0]).toBe("postponed");
  expect((await of("SUSPENDED"))[0]).toBe("suspended");
  expect((await of("CANCELLED"))[0]).toBe("cancelled");
  expect((await of("FINISHED"))[0]).toBe("finished");
});

test("a match moved months away leaves the old date", async () => {
  fakeFeed([raw()]);
  await syncFixtures(NOW);
  const calls = fakeFeed([], [raw({ utcDate: "2027-03-10T20:00:00Z" })]);
  expect(await syncFixtures(NOW)).toMatchObject({ moved: 1 });
  expect(calls.at(-1)!.searchParams.get("ids")).toBe("1");
  expect((await Fixture.findOne())!.lagosDate).toBe("2027-03-10");
});

test("a match added by hand hides the same match from the feed, until it's cancelled", async () => {
  const arsenal = (await Team.findOne({ slug: "arsenal" }))!;
  // Staff type "Fulham"; the feed calls them "Fulham FC".
  const m = await manual({ homeTeamId: arsenal._id, awayName: "Fulham" });
  await manual({ homeName: "Nigeria", awayName: "Ghana" });
  fakeFeed([raw({ awayTeam: FUL }), raw({ id: 2, utcDate: "2027-01-16T17:30:00Z" }), raw({ id: 3, homeTeam: team(64, "Liverpool FC") })]);
  await syncFixtures(NOW);
  const hidden = async () => (await Fixture.find({ suppressed: true })).map((f) => f.externalId);
  expect(await hidden()).toEqual(["fd:1"]);
  m.status = "cancelled";
  await m.save();
  await syncFixtures(NOW);
  expect(await hidden()).toEqual([]);
});

test("a feed failure changes nothing and never leaks the key", async () => {
  fakeFeed([raw()]);
  await syncFixtures(NOW);
  fakeFeed([], [], 429);
  const e = await syncFixtures(NOW).catch((x: Error) => x);
  expect(e).toBeInstanceOf(Error);
  expect((e as Error).message).toContain("429");
  expect((e as Error).message).not.toContain("fd-secret");
  expect(await Fixture.countDocuments({ status: "scheduled" })).toBe(1);
  vi.stubEnv("FOOTBALL_DATA_TOKEN", "");
  await expect(fetchFixtures("2027-01-04", "2027-01-05")).rejects.toThrow(/FOOTBALL_DATA_TOKEN/);
});

test("the scheduled job needs its secret, and every run is recorded", async () => {
  const soon = new Date(Date.now() + 3 * 864e5).toISOString();
  const get = (auth?: string) => cron(new Request("http://localhost/api/cron/fixtures", { headers: auth ? { authorization: auth } : {} }));
  fakeFeed([raw({ utcDate: soon })]);
  vi.stubEnv("CRON_SECRET", "");
  expect((await get("Bearer ")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "cron-secret");
  expect((await get()).status).toBe(401);
  expect((await get("Bearer wrong")).status).toBe(401);
  expect(await CronRun.countDocuments()).toBe(0);

  const ok = await get("Bearer cron-secret");
  expect(ok.status).toBe(200);
  expect(await ok.json()).toMatchObject({ created: 1 });
  fakeFeed([], [], 500);
  expect((await get("Bearer cron-secret")).status).toBe(500);
  expect((await CronRun.find().sort({ at: 1 })).map((r) => [r.job, r.ok])).toEqual([["fixtures", true], ["fixtures", false]]);
});

test("next match: soonest still to come, skipping hidden, called-off and unconfirmed ones", async () => {
  const arsenal = (await Team.findOne({ slug: "arsenal" }))!;
  const at = (h: number) => new Date(NOW.getTime() + h * HOUR);
  const mine = { homeTeamId: arsenal._id };
  await manual({ ...mine, kickoffAt: at(-1), awayName: "Started" });
  await manual({ ...mine, kickoffAt: at(1), awayName: "Off", status: "postponed" });
  await manual({ ...mine, kickoffAt: at(2), awayName: "Hidden", suppressed: true });
  await manual({ ...mine, kickoffAt: at(3), awayName: "No time", timeTbc: true });
  await manual({ ...mine, kickoffAt: at(5), awayName: "Later", showing: true });
  await manual({ ...mine, kickoffAt: at(4), awayName: "Next" });
  expect(await nextMatch({ teamId: arsenal._id }, NOW)).toEqual({
    home: { code: "ARS", shortName: "Arsenal", color: "#DB0007" },
    away: { code: "", shortName: "Next", color: null },
    kickoffAt: at(4).toISOString(),
    competition: "Friendly",
  });
  // The links page shows only what's on the big screen.
  expect((await nextMatch({ showing: true }, NOW))!.away.shortName).toBe("Later");
  const chelsea = (await Team.findOne({ slug: "chelsea" }))!;
  expect(await nextMatch({ teamId: chelsea._id }, NOW)).toBeNull();
});

test("joining tells members their team's next match, on screen and in the welcome email", async () => {
  const sent = fakeResend();
  const arsenal = (await Team.findOne({ slug: "arsenal" }))!;
  const day = lagosDate(new Date(Date.now() + 5 * 864e5));
  await manual({ homeTeamId: arsenal._id, awayName: "Fulham <b>", kickoffAt: new Date(`${day}T17:30:00Z`) });
  const r = await joinMember(joinSchema.parse(joinBody()));
  expect(r.nextMatch).toMatchObject({ home: { code: "ARS" }, kickoffAt: `${day}T17:30:00.000Z` });
  expect(sent[0].body.text).toMatch(/Next up: Arsenal v Fulham <b>, \w{3},? \d+ \w+ at 6:30pm Lagos time/);
  expect(sent[0].body.html).toContain("Fulham &lt;b&gt;");
  const other = await joinMember(joinSchema.parse(joinBody({ email: "b@example.com", phone: "08099999999", teamSlug: "sevilla" })));
  expect(other.nextMatch).toBeNull();
  expect(sent[1].body.text).not.toContain("Next up");
});

test("every Champions League match is kept, and big matches come with shirt colours", async () => {
  const bay = team(5, "FC Bayern München");
  const cl = { code: "CL", name: "UEFA Champions League" };
  fakeFeed([
    raw({ id: 1, competition: cl, homeTeam: bay, awayTeam: team(999, "Unknown FC") }),
    raw({ id: 2, homeTeam: FUL, awayTeam: ARS, utcDate: "2027-01-10T17:30:00Z" }),
    raw({ id: 3, homeTeam: team(62, "Everton FC"), awayTeam: FUL, utcDate: "2027-01-08T17:30:00Z" }),
    raw({ id: 4, homeTeam: FUL, awayTeam: team(402, "Brentford FC") }),
  ]);
  expect((await syncFixtures(NOW)).kept).toBe(3);
  const { matches } = await getWhatsOn(NOW);
  expect(matches.map((m) => [m.home.shortName, m.big])).toEqual([["Everton", false], ["Bayern München", true], ["Fulham", true]]);
  expect(matches[1].kits.map((k) => k.primary)).toEqual(["#DC052D", "#F4EBD6"]);
  expect(matches[2].kits[1].primary).toBe("#DB0007");
});

test("a nickname can be 1 letter or very long", async () => {
  fakeResend();
  const names = ["J", "JO", "THE GREATEST STRIKER IN LAGOS"];
  for (let i = 0; i < names.length; i++) {
    const shirtName = names[i];
    const body = joinBody({ email: `n${i}@example.com`, phone: `0803123400${i}`, shirtName });
    await joinMember(joinSchema.parse(body));
    expect((await Member.findOne({ email: `n${i}@example.com` }))!.shirt!.name).toBe(shirtName);
  }
});

test("the weekend runs Friday to Sunday", () => {
  const w = { from: "2027-01-08", to: "2027-01-10" };
  for (const d of ["2027-01-04", "2027-01-08", "2027-01-09", "2027-01-10"]) expect(weekendOf(d)).toEqual(w);
  expect(weekendOf("2027-01-11").to).toBe("2027-01-17");
});

test("main matches: at most 6 this weekend, headline teams first, in kick-off order; else the next few", () => {
  const m = (id: string, date: string, teams: string[], over = {}) => ({ id, date, teams, big: true, showing: false, ...over }) as WhatsOnMatch;
  const sat = "2027-01-09";
  const all = [
    m("midweek", "2027-01-06", ["arsenal"]),
    m("city", sat, ["manchester-city"]), m("spurs", sat, ["tottenham"]), m("pool", sat, ["liverpool"]),
    m("villa", sat, ["aston-villa"], { big: false }), m("ticked", sat, ["everton"], { big: false, showing: true }),
    m("ars", sat, ["arsenal"]), m("mun", sat, ["manchester-united"]), m("che", sat, ["chelsea"]), m("rma", sat, ["real-madrid"]), m("bar", "2027-01-10", ["barcelona"]),
  ];
  const ids = (list: WhatsOnMatch[]) => mainMatches(list, "2027-01-04").matches.map((x) => x.id);
  expect(ids(all)).toEqual(["ticked", "ars", "mun", "che", "rma", "bar"]);
  expect(mainMatches(all.slice(0, 1), "2027-01-04")).toMatchObject({ weekend: false, matches: [{ id: "midweek" }] });
  expect(ids([])).toEqual([]);
});
