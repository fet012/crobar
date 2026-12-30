import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET as cron } from "@/app/api/cron/matchday/route";
import { listMatches } from "@/lib/admin/matches";
import { sendEmail } from "@/lib/email/send";
import { sendMatchdayEmails } from "@/lib/fixtures/matchday";
import { matchdaySendAt } from "@/lib/fixtures/sendTime";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { CronRun, EmailSend, Fixture, Member, Team } from "@/models";
import { fakeResend, joinBody, setBusiness, useTestDb } from "./testDb";

useTestDb("matchday");
const at = (iso: string) => vi.setSystemTime(new Date(iso));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at("2027-01-09T09:00:00Z"); // 10:00 in Lagos, on match day
  setBusiness();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const run = (o = {}) => sendMatchdayEmails({ paceMs: 0, ...o });
const teamId = async (slug: string) => (await Team.findOne({ slug }))!._id;
/** Arsenal v Chelsea, 6:30pm Lagos on 9 January, on the big screen. */
const match = async (over: Record<string, unknown> = {}) =>
  Fixture.create({
    source: "manual", competition: { name: "Premier League" }, homeTeamId: await teamId("arsenal"), awayTeamId: await teamId("chelsea"),
    homeName: "Arsenal", awayName: "Chelsea", kickoffAt: new Date("2027-01-09T17:30:00Z"), showing: true, ...over,
  });
let n = 0;
/** A fan who joined last week and wants match-day emails. */
const fan = async (teamSlug = "arsenal", over: Record<string, unknown> = {}) => {
  const i = ++n;
  const email = `fan${i}@example.com`;
  await joinMember(joinSchema.parse(joinBody({ email, phone: `0803${String(1000000 + i)}`, teamSlug, marketing: true, from: "home" })));
  await Member.collection.updateOne({ email }, { $set: { createdAt: new Date("2027-01-01T12:00:00Z"), welcomeEmail: "sent", ...over } });
  const m = (await Member.findOne({ email }))!;
  await EmailSend.deleteMany({ memberId: m._id });
  return m;
};

test("send time: 9am on the day, or 6pm the evening before for morning kick-offs", () => {
  const s = (iso: string) => matchdaySendAt(new Date(iso)).toISOString();
  expect(s("2027-01-09T20:00:00Z")).toBe("2027-01-09T08:00:00.000Z"); // 21:00 Lagos
  expect(s("2027-01-09T11:00:00Z")).toBe("2027-01-09T08:00:00.000Z"); // 12:00 Lagos
  expect(s("2027-01-09T10:59:00Z")).toBe("2027-01-08T17:00:00.000Z"); // 11:59 Lagos
  expect(s("2027-01-09T00:00:00Z")).toBe("2027-01-08T17:00:00.000Z"); // 01:00 Lagos
});

test("fans of both teams get one email; other fans get none", async () => {
  const [a] = [await fan("arsenal"), await fan("chelsea"), await fan("sevilla")];
  const f = await match();
  const sent = fakeResend();
  expect(await run()).toMatchObject({ matches: 1, sent: 2, failed: 0 });
  expect(sent).toHaveLength(2);
  const mail = sent.find((s) => s.body.to === a.email)!.body;
  expect(mail.subject).toBe("Arsenal v Chelsea today, 6:30pm kick-off");
  expect(mail.text).toMatch(/Arsenal play today at 6:30pm\. It’s on the big screen at Crobar.*we’ll be expecting you/);
  expect(mail.text).toContain("Test Bar Ltd, 1 Test Street, Lagos");
  expect(mail.html).toContain("6:30pm");
  expect(mail.headers["List-Unsubscribe"]).toBeTruthy();
  expect((await EmailSend.findOne({ memberId: a._id }))!.fixtureIds.map(String)).toEqual([String(f._id)]);
  // The next run, and two at once, send nothing more.
  await Promise.all([run(), run()]);
  expect(sent).toHaveLength(2);
});

test("two runs at the same moment still send one email each", async () => {
  await fan();
  await fan();
  await match();
  const sent = fakeResend();
  await Promise.all([run(), run(), run()]);
  expect(sent).toHaveLength(2);
});

test("only matches ticked 'On the big screen', still on, with a known time", async () => {
  await fan();
  const f = await match({ showing: false });
  const sent = fakeResend();
  const off = [
    { showing: false },
    { showing: true, status: "postponed" },
    { status: "cancelled" },
    { status: "scheduled", suppressed: true },
    { suppressed: false, timeTbc: true },
  ];
  for (const change of off) {
    await Fixture.updateOne({ _id: f._id }, { $set: change });
    expect((await run()).sent).toBe(0);
  }
  await Fixture.updateOne({ _id: f._id }, { $set: { timeTbc: false } });
  expect((await run()).sent).toBe(1);
  expect(sent).toHaveLength(1);
});

test("a match unticked while emails are going out stops the rest", async () => {
  await fan();
  await fan();
  await fan();
  const f = await match();
  const sent = fakeResend(async () => {
    await Fixture.updateOne({ _id: f._id }, { $set: { showing: false } });
    return Response.json({ id: "re_1" });
  });
  await run({ atOnce: 1 });
  expect(sent).toHaveLength(1);
});

test("not before 9am, not in the last hour, never at night", async () => {
  await fan();
  await match();
  const sent = fakeResend();
  for (const t of ["2027-01-08T17:00:00Z", "2027-01-09T07:59:00Z", "2027-01-09T16:31:00Z", "2027-01-09T18:00:00Z"]) {
    at(t);
    await run();
  }
  expect(sent).toHaveLength(0);

  // 10am kick-off on Sunday: due at 6pm on Saturday, but ticked at 11pm, so it waits until 8am.
  await Fixture.deleteMany({});
  await match({ kickoffAt: new Date("2027-01-10T09:00:00Z") });
  at("2027-01-09T22:00:00Z");
  await run();
  at("2027-01-10T02:00:00Z");
  await run();
  expect(sent).toHaveLength(0);
  at("2027-01-10T07:00:00Z");
  await run();
  expect(sent).toHaveLength(1);
  expect(sent[0].body.subject).toContain("today");
});

test("an early kick-off is announced the evening before as tomorrow", async () => {
  await fan();
  await match({ kickoffAt: new Date("2027-01-10T00:00:00Z") });
  at("2027-01-09T17:00:00Z");
  const sent = fakeResend();
  await run();
  expect(sent[0].body.subject).toBe("Arsenal v Chelsea tomorrow, 1am kick-off");
});

test("a team playing twice in a day: one email with both matches", async () => {
  await fan();
  await match();
  await match({ awayTeamId: null, awayName: "Fulham", kickoffAt: new Date("2027-01-09T12:00:00Z") });
  const sent = fakeResend();
  await run();
  expect(sent).toHaveLength(1);
  expect(sent[0].body.text).toMatch(/Arsenal v Fulham[\s\S]*Arsenal v Chelsea/);
});

test("never a second email the same day: not after a welcome, not for another match, not of another kind", async () => {
  const m = await fan();
  await Member.updateOne({ _id: m._id }, { $set: { "prefs.matchday": false } });
  const sent = fakeResend();
  // Joined this morning: the welcome email already says who's next.
  await joinMember(joinSchema.parse(joinBody({ marketing: true })));
  expect(sent).toHaveLength(1);
  await match();
  await run();
  at("2027-01-09T12:00:00Z");
  await run();
  expect(sent).toHaveLength(1);

  await Member.updateOne({ _id: m._id }, { $set: { "prefs.matchday": true } });
  await run();
  expect(sent).toHaveLength(2);
  const send = (dedupeKey: string) =>
    sendEmail({ to: m.email, subject: "x", html: "x", text: "x", kind: "matchday", memberId: m._id, dedupeKey });
  // Even if the match is replaced or moved, and even when two are tried at once.
  expect(await Promise.all([send("other-1"), send("other-2")])).toEqual(["skipped", "skipped"]);
  at("2027-01-09T23:30:00Z"); // half past midnight in Lagos: a new day
  expect((await Promise.all([send("other-1"), send("other-2")])).sort()).toEqual(["sent", "skipped"]);
});

test("a brand-new member isn't emailed while their welcome is on its way", async () => {
  await fan("arsenal", { createdAt: new Date("2027-01-09T08:58:00Z") });
  await match();
  const sent = fakeResend();
  await run();
  expect(sent).toHaveLength(0);
});

test("only fans who said yes, and at most 4 emails a week", async () => {
  await fan("arsenal", { "prefs.matchday": false });
  await fan("arsenal", { emailOptOut: true });
  const m = await fan();
  await match();
  for (const d of [3, 4, 5, 6]) {
    await EmailSend.create({ memberId: m._id, kind: "matchday", dedupeKey: `old${d}`, status: "sent", claimedAt: new Date(`2027-01-0${d}T09:00:00Z`) });
  }
  const sent = fakeResend();
  await run();
  expect(sent).toHaveLength(0);
  await EmailSend.deleteOne({ dedupeKey: "old3" });
  await run();
  expect(sent).toHaveLength(1);
});

test("a failed email is tried again on later runs, but not forever", async () => {
  await fan();
  await match();
  const bad = fakeResend(() => Response.json({ name: "validation_error", message: "no", statusCode: 422 }, { status: 422 }));
  expect(await run()).toMatchObject({ sent: 0, failed: 1 });
  for (let i = 0; i < 6; i++) await run();
  expect(bad).toHaveLength(4);
  await EmailSend.updateOne({}, { $set: { attempts: 1 } });
  const good = fakeResend();
  expect((await run()).sent).toBe(1);
  expect(good).toHaveLength(1);
});

test("stops early when every email is failing, and respects the limit per run", async () => {
  for (let i = 0; i < 12; i++) await fan();
  await match();
  const bad = fakeResend(() => Response.json({ name: "daily_quota_exceeded", message: "quota", statusCode: 429 }, { status: 429 }));
  expect((await run({ atOnce: 1 })).stopped).toMatch(/failing/);
  expect(bad.length).toBeLessThanOrEqual(5);
  await EmailSend.deleteMany({});
  vi.stubEnv("MATCHDAY_BATCH_LIMIT", "5");
  const sent = fakeResend();
  expect(await run()).toMatchObject({ sent: 5 });
  await run();
  await run();
  expect(sent).toHaveLength(12);
});

test("nothing goes out until the business name, address and Resend are set up", async () => {
  const m = await fan();
  await match();
  const sent = fakeResend();
  setBusiness(null, null);
  expect((await run()).blocked).toMatch(/business name/i);
  expect(await sendEmail({ to: m.email, subject: "x", html: "x", text: "x", kind: "matchday", memberId: m._id, dedupeKey: "k" })).toBe("skipped");
  expect((await listMatches()).emailsBlocked).toMatch(/business name/i);
  setBusiness();
  vi.stubEnv("RESEND_API_KEY", "");
  expect((await run()).blocked).toMatch(/Resend/);
  expect(sent).toHaveLength(0);
  expect(await EmailSend.countDocuments()).toBe(0);
});

test("a welcome email that failed today is tried again, instead of a match-day one", async () => {
  await joinMember(joinSchema.parse(joinBody({ marketing: true }))); // Resend isn't set up: fails
  expect((await Member.findOne())!.welcomeEmail).toBe("failed");
  await match();
  at("2027-01-09T09:30:00Z");
  const sent = fakeResend();
  expect(await run()).toMatchObject({ welcomes: 1, sent: 0 });
  expect(sent.map((s) => s.body.subject)).toEqual(["Welcome to the Crobar squad, Ade"]);
  expect((await Member.findOne())!.welcomeEmail).toBe("sent");
});

test("staff see how many were emailed", async () => {
  await fan();
  await fan("chelsea");
  await match();
  expect((await listMatches()).rows[0]).toMatchObject({ toEmail: 2, emailed: 0, emailFailed: 0 });
  fakeResend();
  await run();
  expect((await listMatches()).rows[0]).toMatchObject({ emailed: 2, emailFailed: 0 });
});

test("the scheduled job needs its secret and is recorded", async () => {
  vi.stubEnv("CRON_SECRET", "s3");
  const get = (auth: string) => cron(new Request("http://localhost/api/cron/matchday", { headers: { authorization: auth } }));
  expect((await get("Bearer no")).status).toBe(401);
  fakeResend();
  expect((await get("Bearer s3")).status).toBe(200);
  expect((await CronRun.findOne())!).toMatchObject({ job: "matchday", ok: true });
});
