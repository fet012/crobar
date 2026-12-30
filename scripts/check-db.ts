// npm run db:check — runs the data layer against a throwaway in-memory MongoDB (no Atlas needed)
// and checks the constraints the later phases rely on. Exits 1 on any failure.
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { dbConnect, isDuplicateKey } from "@/lib/db";
import { lagosDate } from "@/lib/lagos";
import { toE164 } from "@/lib/phone";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { isDeviceTokenShape, newDeviceToken, sha256 } from "@/lib/tokens";
import { email, requiredText, shirtName, shirtNumber, text } from "@/lib/validators";
import { PRIVACY_POLICY_VERSION } from "@/lib/privacy";
import { Draw, DrawEntry, EmailSend, Fixture, Member, Night, Team, Visit } from "@/models";
import { getSettings } from "@/models/Settings";
import { ensureIndexes, seedTeams } from "./_db";

let failed = 0;
const ok = (name: string, cond: boolean, detail = "") => {
  console.log(`${cond ? "  ✓" : "  ✗"} ${name}${!cond && detail ? ` — ${detail}` : ""}`);
  if (!cond) failed++;
};
const dup = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return false;
  } catch (e) {
    return isDuplicateKey(e);
  }
};
const invalid = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return false;
  } catch (e) {
    return e instanceof mongoose.Error.ValidationError;
  }
};

function memberData(over: Record<string, unknown> = {}) {
  const now = new Date();
  return {
    fullName: "Ade Bello",
    firstName: "Ade",
    email: "ade@example.com",
    phone: "+2348031234567",
    phoneCountry: "NG",
    shirt: { name: "ADE", number: 9 },
    consent: { privacyAt: now, privacyVersion: PRIVACY_POLICY_VERSION, age18At: now },
    source: "qr",
    ...over,
  };
}

(async () => {
  console.log("Starting in-memory MongoDB…");
  const server = await MongoMemoryServer.create();
  await dbConnect(server.getUri("crobar_check"));

  console.log("\nIndexes");
  await ensureIndexes();

  console.log("\nSeed");
  const first = await seedTeams();
  ok(`seed:teams inserts the 15 teams (${first.created})`, first.created === 15 && first.total === 15);
  ok("10 Premier League + 5 La Liga", (await Team.countDocuments({ league: "epl" })) === 10 && (await Team.countDocuments({ league: "laliga" })) === 5);
  await Team.updateOne({ slug: "arsenal" }, { $set: { "colors.primary": "#AA0000" } });
  const again = await seedTeams();
  ok("re-running the seed creates nothing and keeps admin edits", again.created === 0 && (await Team.findOne({ slug: "arsenal" }))?.colors?.primary === "#AA0000");
  const reset = await seedTeams({ reset: true });
  ok("--reset restores seed colours", reset.updated >= 1 && (await Team.findOne({ slug: "arsenal" }))?.colors?.primary === "#DB0007");
  ok("striped teams get a number panel", (await Team.countDocuments({ "colors.pattern": "stripes", "colors.numberPanel": true })) === 4);

  console.log("\nMember");
  const arsenal = await Team.findOne({ slug: "arsenal" });
  const teamId = arsenal!._id;
  const m1 = await Member.create(memberData({ teamId }));
  ok("member without devices saves", !!m1._id);
  ok("second member without devices saves (no null clash on token index)", !!(await Member.create(memberData({ teamId, email: "b@example.com", phone: "+2348031234568" })))._id);
  ok("a member must have a team", await invalid(() => Member.create(memberData({ email: "noteam@example.com" }))));
  ok("email is unique (case-insensitive)", await dup(() => Member.create(memberData({ teamId, email: "ADE@example.com" }))));
  await Member.updateOne({ _id: m1._id }, { $set: { code: "ADE-9" } });
  ok("a member's code is unique", await dup(() => Member.create(memberData({ teamId, email: "code@example.com", code: "ADE-9" }))));
  const hash = sha256(newDeviceToken());
  const now = new Date();
  await Member.updateOne({ _id: m1._id }, { $push: { deviceTokens: { hash, addedAt: now, lastSeenAt: now } } });
  ok("a device token can't belong to two members", await dup(() => Member.create(memberData({ teamId, email: "c@example.com", deviceTokens: [{ hash, addedAt: now, lastSeenAt: now }] }))));
  const four = Array.from({ length: 4 }, () => ({ hash: sha256(newDeviceToken()), addedAt: now, lastSeenAt: now }));
  ok("at most 3 devices per member", await invalid(() => Member.create(memberData({ teamId, email: "d@example.com", deviceTokens: four }))));
  ok("shirt name must be A–Z etc.", await invalid(() => Member.create(memberData({ teamId, email: "e@example.com", shirt: { name: "ade<3", number: 9 } }))));
  ok("shirt number 0–99", await invalid(() => Member.create(memberData({ teamId, email: "f@example.com", shirt: { name: "ADE", number: 100 } }))));
  ok("phone must be E.164", await invalid(() => Member.create(memberData({ teamId, email: "g@example.com", phone: "08031234567" }))));

  console.log("\nVisit");
  const day = lagosDate(new Date());
  await Visit.create({ memberId: m1._id, at: new Date(), lagosDate: day, method: "join" });
  ok("one visit per member per Lagos day", await dup(() => Visit.create({ memberId: m1._id, at: new Date(), lagosDate: day, method: "token" })));
  ok("next day is a new visit", !!(await Visit.create({ memberId: m1._id, at: new Date(), lagosDate: "2099-01-01", method: "token" }))._id);

  console.log("\nFixture");
  const fx = await Fixture.create({ source: "manual", competition: { name: "AFCON" }, homeName: "Nigeria", awayName: "Ghana", kickoffAt: new Date("2027-01-10T23:30:00Z") });
  ok("lagosDate derived from kickoff (23:30 UTC = next Lagos day)", fx.lagosDate === "2027-01-11", String(fx.lagosDate));
  await Fixture.create({ source: "manual", competition: { name: "Friendly" }, homeName: "A", awayName: "B", kickoffAt: new Date() });
  ok("manual fixtures without externalId don't clash", (await Fixture.countDocuments({ source: "manual" })) === 2);
  await Fixture.create({ source: "feed", externalId: "fd:1", competition: { name: "PL" }, homeName: "A", awayName: "B", kickoffAt: new Date() });
  ok("feed externalId is unique", await dup(() => Fixture.create({ source: "feed", externalId: "fd:1", competition: { name: "PL" }, homeName: "A", awayName: "B", kickoffAt: new Date() })));

  console.log("\nEmailSend (claim-before-send)");
  const key = `matchday:${m1._id}:${day}`;
  await EmailSend.create({ memberId: m1._id, kind: "matchday", dedupeKey: key, status: "claimed", claimedAt: new Date() });
  ok("second claim for the same dedupeKey fails", await dup(() => EmailSend.create({ memberId: m1._id, kind: "matchday", dedupeKey: key, status: "claimed" })));

  console.log("\nDraw");
  const draw = await Draw.create({ name: "Test", opensAt: new Date(), endsAt: new Date(Date.now() + 864e5), rulesVersion: "v1" });
  await DrawEntry.create({ drawId: draw._id, memberId: m1._id, phone: m1.phone });
  ok("one entry per member per draw", await dup(() => DrawEntry.create({ drawId: draw._id, memberId: m1._id, phone: "+2348000000000" })));
  ok("one entry per phone per draw", await dup(() => DrawEntry.create({ drawId: draw._id, memberId: new mongoose.Types.ObjectId(), phone: m1.phone })));
  const racers = await Promise.allSettled(
    Array.from({ length: 5 }, () => DrawEntry.create({ drawId: draw._id, memberId: new mongoose.Types.ObjectId(), phone: "+2348099999999" })),
  );
  ok("5 concurrent entries with one phone → exactly 1 succeeds", racers.filter((r) => r.status === "fulfilled").length === 1);

  console.log("\nNight, Settings");
  ok("a Night needs a date or a weekday", await invalid(() => Night.create({ title: "Quiz", startTime: "19:00" })));
  ok("not both", await invalid(() => Night.create({ title: "Quiz", startTime: "19:00", date: "2027-01-06", weekday: 3 })));
  ok("weekly Night saves", !!(await Night.create({ title: "Wings & snooker", startTime: "18:00", weekday: 3 }))._id);
  const s = await getSettings();
  ok("settings singleton defaults to drawEnabled: false", s?.drawEnabled === false);
  await getSettings();
  ok("settings stays a singleton", (await mongoose.connection.collection("settings").countDocuments()) === 1);

  console.log("\nRate limit");
  const t0 = new Date("2027-01-01T12:00:05Z");
  const results = [];
  for (let i = 0; i < 31; i++) results.push(await rateLimit({ bucket: "join:ip", id: "1.2.3.4", limit: 30, windowSec: 600, now: t0 }));
  ok("30 requests allowed, 31st blocked", results[29].ok && !results[30].ok);
  ok("other IPs unaffected", (await rateLimit({ bucket: "join:ip", id: "5.6.7.8", limit: 30, windowSec: 600, now: t0 })).ok);
  ok("unknown IP is never limited", (await rateLimit({ bucket: "join:ip", id: null, limit: 0, windowSec: 600, now: t0 })).ok);
  ok("new window resets", (await rateLimit({ bucket: "join:ip", id: "1.2.3.4", limit: 30, windowSec: 600, now: new Date(t0.getTime() + 600e3) })).ok);
  ok("rightmost X-Forwarded-For", clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 10.0.0.1, 41.58.1.2" })) === "41.58.1.2");

  console.log("\nHelpers");
  ok("0803 123 4567 → +2348031234567", toE164("0803 123 4567") === "+2348031234567");
  ok("+44 7911 123456 with NG default → UK E.164", toE164("+44 7911 123456") === "+447911123456");
  ok("junk phone → null", toE164("12345") === null);
  ok("device token is 32 url-safe chars", isDeviceTokenShape(newDeviceToken()) && !isDeviceTokenShape("x".repeat(31)));
  ok("shirt name uppercased", shirtName.safeParse("o'neil").success && shirtName.parse("o'neil") === "O'NEIL");
  ok("shirt name: 1 letter or 30 are both fine", shirtName.safeParse("J").success && shirtName.safeParse("A".repeat(30)).success);
  ok("shirt name rejects digits", !shirtName.safeParse("ADE9").success);
  ok("shirt number coerces '12'", shirtNumber.parse("12") === 12 && !shirtNumber.safeParse("7.5").success);
  ok("email lowercased", email.parse(" Ade@Example.COM ") === "ade@example.com");
  ok("requiredText rejects HTML", !requiredText(60).safeParse("<b>Ade</b>").success);
  ok("text('') → undefined", text(100).parse("") === undefined);
  ok("lagosDate: 23:30 UTC → next day", lagosDate(new Date("2027-03-01T23:30:00Z")) === "2027-03-02");

  await mongoose.disconnect();
  await server.stop();
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nAll checks passed.");
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
