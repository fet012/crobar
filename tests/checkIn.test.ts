import { expect, test } from "vitest";
import { checkIn } from "@/lib/checkIn";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { newDeviceToken } from "@/lib/tokens";
import { Fixture, Member, Team, Visit } from "@/models";
import { joinBody, useTestDb } from "./testDb";

useTestDb("check_in");

const NOW = new Date("2027-01-10T18:00:00Z");
const DAY = 864e5;
const joinFromHome = async (over = {}) =>
  (await joinMember(joinSchema.parse(joinBody({ from: "home", ...over })), { now: new Date(+NOW - 7 * DAY) })).deviceToken;

const fixture = async (over: Record<string, unknown> = {}) =>
  Fixture.create({
    source: "manual",
    competition: { name: "Premier League" },
    homeTeamId: (await Team.findOne({ slug: "arsenal" }))!._id,
    homeName: "Arsenal FC",
    awayName: "Leyton Orient",
    kickoffAt: new Date("2027-01-10T17:30:00Z"),
    ...over,
  });

test("first scan logs a visit and greets the member", async () => {
  const token = await joinFromHome();
  expect(await checkIn(token, NOW)).toEqual({ firstName: "Ade", visit: "logged", visitCount: 1, jersey: false, fixture: null });
  expect(await Visit.find().lean()).toMatchObject([{ lagosDate: "2027-01-10", method: "token" }]);
});

test("a second scan the same day changes nothing", async () => {
  const token = await joinFromHome();
  await checkIn(token, NOW);
  expect(await checkIn(token, new Date(+NOW + 3600e3))).toMatchObject({ visit: "already", visitCount: 1 });
  expect(await Visit.countDocuments()).toBe(1);
  expect((await Member.findOne())!.visitCount).toBe(1);
});

test("scanning after joining at the venue the same day isn't a second visit", async () => {
  const { deviceToken } = await joinMember(joinSchema.parse(joinBody()), { now: NOW });
  expect(await checkIn(deviceToken, NOW)).toMatchObject({ visit: "already", visitCount: 1 });
});

test("the next Lagos day counts again", async () => {
  const token = await joinFromHome();
  await checkIn(token, NOW);
  expect(await checkIn(token, new Date(+NOW + DAY))).toMatchObject({ visit: "logged", visitCount: 2 });
});

test("five simultaneous scans log one visit", async () => {
  const token = await joinFromHome();
  const rs = await Promise.all(Array.from({ length: 5 }, () => checkIn(token, NOW)));
  expect(rs.filter((r) => r?.visit === "logged")).toHaveLength(1);
  expect((await Member.findOne())!.visitCount).toBe(1);
});

test("outside opening hours: greeted, no visit", async () => {
  const token = await joinFromHome();
  const r = await checkIn(token, NOW, { open: "12:00", close: "18:00" });
  expect(r).toMatchObject({ firstName: "Ade", visit: "closed", visitCount: 0 });
  expect(await Visit.countDocuments()).toBe(0);
});

test("the device is marked as just used", async () => {
  await checkIn(await joinFromHome(), NOW);
  expect((await Member.findOne())!.deviceTokens[0].lastSeenAt).toEqual(NOW);
});

test.each([undefined, 42, "short", { $ne: null }])("junk token %j is unknown", async (token) => {
  await joinFromHome();
  expect(await checkIn(token, NOW)).toBeNull();
});

test("a token nobody owns is unknown", async () => {
  await joinFromHome();
  expect(await checkIn(newDeviceToken(), NOW)).toBeNull();
});

test("shows today's match for their team, even against a club we don't list", async () => {
  const token = await joinFromHome();
  await fixture();
  expect((await checkIn(token, NOW))!.fixture).toEqual({
    home: { code: "ARS", shortName: "Arsenal", color: "#DB0007" },
    away: { code: "", shortName: "Leyton Orient", color: null },
    kickoffAt: "2027-01-10T17:30:00.000Z",
    competition: "Premier League",
  });
});

test.each([
  ["tomorrow", { kickoffAt: new Date("2027-01-11T17:30:00Z") }],
  ["postponed", { status: "postponed" }],
  ["suppressed", { suppressed: true }],
  ["another team's", { homeTeamId: null }],
])("doesn't show a match that is %s", async (_, over) => {
  const token = await joinFromHome();
  await fixture(over);
  expect((await checkIn(token, NOW))!.fixture).toBeNull();
});
