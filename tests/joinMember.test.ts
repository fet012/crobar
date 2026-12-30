import { expect, test } from "vitest";
import { joinSchema } from "@/lib/join";
import { joinMember, NotThisMemberError } from "@/lib/joinMember";
import { isDeviceTokenShape, sha256 } from "@/lib/tokens";
import { Draw, DrawEntry, Member, Settings, Team, Visit } from "@/models";
import { joinBody, useTestDb } from "./testDb";

useTestDb("join_member");

const NOW = new Date("2027-01-10T18:00:00Z");
const DAY = 864e5;
const join = (over: Record<string, unknown> = {}, opts: { now?: Date; deviceToken?: string } = {}) =>
  joinMember(joinSchema.parse(joinBody(over)), { now: NOW, ...opts });
const openDraw = async () => {
  await Settings.create({ key: "global", drawEnabled: true });
  return Draw.create({ name: "D", opensAt: new Date(+NOW - DAY), endsAt: new Date(+NOW + DAY), status: "open", rulesVersion: "v1" });
};

test("a new guest at the venue is saved with consent, a hashed token and a visit", async () => {
  const r = await join();
  const m = (await Member.findOne({ email: "ade@example.com" }))!;
  expect(r).toMatchObject({ returning: false, firstName: "Ade", matchdayEmails: false });
  expect(m).toMatchObject({ fullName: "Ade Bello", firstName: "Ade", phone: "+2348031234567", source: "qr", visitCount: 1 });
  expect(m.shirt).toMatchObject({ name: "ADE", number: 9, status: "pending" });
  expect(m.consent?.age18At).toEqual(NOW);
  expect(m.consent?.privacyVersion).toBeTruthy();
  expect(m.consent?.marketingAt).toBeUndefined();
  expect(isDeviceTokenShape(r.deviceToken)).toBe(true);
  expect(m.deviceTokens.map((d) => d.hash)).toEqual([sha256(r.deviceToken)]);
  expect(await Visit.find().lean()).toMatchObject([{ lagosDate: "2027-01-10", method: "join" }]);
});

test("joining from home records no visit", async () => {
  await join({ from: "home" });
  expect(await Visit.countDocuments()).toBe(0);
  expect((await Member.findOne())!).toMatchObject({ source: "home", visitCount: 0 });
});

test("the optional box turns on match-day emails only", async () => {
  expect((await join({ marketing: true })).matchdayEmails).toBe(true);
  const m = (await Member.findOne())!;
  expect(m.prefs).toMatchObject({ matchday: true, nights: false });
  expect(m.consent?.marketingAt).toEqual(NOW);
  expect(m.consent?.marketingVersion).toBeTruthy();
});

test("same email again updates shirt and team but never contact details", async () => {
  await join();
  await Member.updateOne({}, { $set: { "shirt.status": "approved", "shirt.reviewedAt": NOW } });
  const r = await join({ email: "ADE@example.com", fullName: "Eve X", phone: "+234 803 123 4567", shirtName: "KING", teamSlug: "chelsea" });
  expect(r).toMatchObject({ returning: true, firstName: "Eve" }); // the typed name: never reveal the stored one
  expect(await Member.countDocuments()).toBe(1);
  const m = (await Member.findOne())!;
  expect(m).toMatchObject({ fullName: "Ade Bello", phone: "+2348031234567", visitCount: 1 });
  expect(m.shirt).toMatchObject({ name: "KING", status: "pending" });
  expect(m.shirt?.reviewedAt).toBeUndefined();
  expect(m.teamId).toEqual((await Team.findOne({ slug: "chelsea" }))!._id);
});

test("an unchanged shirt keeps its approval", async () => {
  await join();
  await Member.updateOne({}, { $set: { "shirt.status": "approved" } });
  await join();
  expect((await Member.findOne())!.shirt?.status).toBe("approved");
});

test("an unticked box doesn't switch off existing match-day emails", async () => {
  await join({ marketing: true });
  expect((await join({ marketing: false })).matchdayEmails).toBe(true);
});

test("someone who unsubscribed can't be re-subscribed through the form", async () => {
  await join();
  await Member.updateOne({}, { $set: { emailOptOut: true } });
  expect((await join({ marketing: true })).matchdayEmails).toBe(false);
  expect((await Member.findOne())!.prefs?.matchday).toBe(false);
});

test("a visit the next day counts", async () => {
  await join();
  await join({}, { now: new Date(+NOW + DAY) });
  const m = (await Member.findOne())!;
  expect(m.visitCount).toBe(2);
  expect(m.firstVisitAt).toEqual(NOW);
  expect(m.lastVisitAt).toEqual(new Date(+NOW + DAY));
});

test("a fourth device replaces the least recently used one", async () => {
  const tokens: string[] = [];
  for (let i = 0; i < 4; i++) tokens.push((await join({}, { now: new Date(+NOW + i * 1000) })).deviceToken);
  expect((await Member.findOne())!.deviceTokens.map((d) => d.hash)).toEqual(tokens.slice(1).map(sha256));
});

test("the same browser keeps its token", async () => {
  const { deviceToken } = await join();
  expect((await join({}, { deviceToken })).deviceToken).toBe(deviceToken);
  expect((await Member.findOne())!.deviceTokens).toHaveLength(1);
});

test("a friend on the same phone gets a new token", async () => {
  const { deviceToken } = await join();
  expect((await join({ email: "friend@example.com" }, { deviceToken })).deviceToken).not.toBe(deviceToken);
});

test("five simultaneous taps make one member and one visit", async () => {
  const rs = await Promise.all(Array.from({ length: 5 }, () => join()));
  expect(rs.filter((r) => !r.returning)).toHaveLength(1);
  expect(await Member.countDocuments()).toBe(1);
  expect(await Visit.countDocuments()).toBe(1);
  expect((await Member.findOne())!.visitCount).toBe(1);
});

test("draw switched off: no entry", async () => {
  await openDraw();
  await Settings.updateOne({}, { $set: { drawEnabled: false } });
  expect((await join()).draw).toBeNull();
  expect(await DrawEntry.countDocuments()).toBe(0);
});

test("draw open: one entry, even after joining twice", async () => {
  const d = await openDraw();
  expect((await join()).draw).toEqual({ endsAt: d.endsAt.toISOString() });
  expect((await join()).draw).toEqual({ endsAt: d.endsAt.toISOString() });
  expect(await DrawEntry.countDocuments()).toBe(1);
});

test("a second email with the same phone joins but isn't told it's in the draw", async () => {
  await openDraw();
  await join();
  expect((await join({ email: "two@example.com" })).draw).toBeNull();
  expect(await DrawEntry.countDocuments()).toBe(1);
  expect(await Member.countDocuments()).toBe(2);
});

test("a draw past its end date takes no entries", async () => {
  await openDraw();
  expect((await join({}, { now: new Date(+NOW + 2 * DAY) })).draw).toBeNull();
});

test.each(["qr", "home"])("someone else's email with the wrong phone (%s): refused, and nothing changes", async (from) => {
  await openDraw();
  await join({ from: "home" });
  const before = await Member.findOne().lean();
  const { deviceToken: stranger } = await join({ email: "stranger@example.com", phone: "08099999999" });
  const [visits, entries] = [await Visit.countDocuments(), await DrawEntry.countDocuments()];
  const attempt = { from, phone: "08099999999", teamSlug: "chelsea", shirtName: "KING", marketing: true };
  await expect(join(attempt)).rejects.toBeInstanceOf(NotThisMemberError);
  await expect(join(attempt, { deviceToken: stranger })).rejects.toBeInstanceOf(NotThisMemberError); // signed in, but as someone else
  expect(await Member.findOne({ email: "ade@example.com" }).lean()).toEqual(before);
  expect([await Visit.countDocuments(), await DrawEntry.countDocuments()]).toEqual([visits, entries]);
});

test("a member with a new number can still use their own signed-in phone, and the stored number stays", async () => {
  const { deviceToken } = await join();
  expect(await join({ phone: "08099999999", teamSlug: "chelsea" }, { deviceToken })).toMatchObject({ returning: true, deviceToken });
  expect((await Member.findOne())!.phone).toBe("+2348031234567");
});
