import mongoose from "mongoose";
import { afterEach, expect, test, vi } from "vitest";
import { sendEmail } from "@/lib/email/send";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { verifyMemberToken } from "@/lib/unsubscribe";
import { EmailSend, Member } from "@/models";
import { fakeResend, joinBody, setBusiness, useTestDb } from "./testDb";

useTestDb("email");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const join = (over: Record<string, unknown> = {}) => joinMember(joinSchema.parse(joinBody(over)));
/** A member with no welcome email on record, so each test starts clean. */
const member = async (over: Record<string, unknown> = {}) => {
  await join(over);
  await EmailSend.deleteMany({});
  return (await Member.findOne())!;
};
const mail = (m: { _id: mongoose.Types.ObjectId; email: string }, over = {}) =>
  ({ to: m.email, subject: "Hi", html: "<p>Hi</p>", text: "Hi", kind: "winner" as const, memberId: m._id, dedupeKey: "k1", ...over });

test("joining sends one welcome email, with plain text and one-click unsubscribe", async () => {
  const sent = fakeResend();
  expect((await join()).welcomeEmail).toBe("sent");
  expect(sent).toHaveLength(1);
  const { body, headers } = sent[0];
  const m = (await Member.findOne())!;
  expect(body).toMatchObject({
    from: "Crobar <hello@send.example.com>",
    to: "ade@example.com",
    reply_to: "replies@example.com",
    subject: "Welcome to the Crobar squad, Ade",
  });
  expect(body.bcc).toBeUndefined();
  expect(body.html).toContain("ADE");
  expect(body.text).toContain("ADE");
  expect(body.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
  const url = new URL(body.headers["List-Unsubscribe"].slice(1, -1));
  expect(url.pathname).toBe("/api/unsubscribe");
  expect(verifyMemberToken(url.searchParams.get("t"))).toBe(String(m._id));
  expect(headers.get("idempotency-key")).toBe(`welcome:${m._id}`);
  expect(m.welcomeEmail).toBe("sent");
  expect((await EmailSend.findOne())!).toMatchObject({ kind: "welcome", status: "sent", providerId: "re_123", attempts: 1 });
});

test("joining again doesn't send a second welcome", async () => {
  const sent = fakeResend();
  await join();
  expect((await join()).welcomeEmail).toBeNull();
  expect(sent).toHaveLength(1);
});

test("five simultaneous taps send one welcome", async () => {
  const sent = fakeResend();
  await Promise.all(Array.from({ length: 5 }, () => join()));
  expect(sent).toHaveLength(1);
});

test("the match-day offer appears only for guests who didn't tick the box", async () => {
  const sent = fakeResend();
  await join();
  await join({ email: "b@example.com", marketing: true });
  expect(sent[0].body.text).toContain("Want match-day emails?");
  expect(sent[1].body.text).not.toContain("Want match-day emails?");
});

test("no draw talk while the draw is off", async () => {
  const sent = fakeResend();
  await join();
  expect(sent[0].body.html + sent[0].body.text).not.toMatch(/draw|win a/i);
});

test("names can't inject HTML", async () => {
  const sent = fakeResend();
  await join({ fullName: `A&"B Bello` });
  expect(sent[0].body.html).toContain("A&amp;&quot;B");
  expect(sent[0].body.html).not.toContain(`A&"B`);
});

test("email not set up yet: joining still works and the failure is recorded", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  expect(await join()).toMatchObject({ returning: false, welcomeEmail: "failed" });
  expect((await Member.findOne())!.welcomeEmail).toBe("failed");
  expect((await EmailSend.findOne())!).toMatchObject({ status: "failed", error: "RESEND_API_KEY or EMAIL_FROM is not set" });
});

test("a failed welcome is retried when the guest joins again", async () => {
  await join();
  const sent = fakeResend();
  expect((await join()).welcomeEmail).toBe("sent");
  expect(sent).toHaveLength(1);
  expect(await EmailSend.countDocuments()).toBe(1);
});

test("a Resend error is recorded without the guest's address", async () => {
  fakeResend(() => Response.json({ name: "validation_error", message: "Bad to: ade@example.com", statusCode: 422 }, { status: 422 }));
  expect((await join()).welcomeEmail).toBe("failed");
  const { error } = (await EmailSend.findOne())!;
  expect(error).toContain("validation_error");
  expect(error).not.toContain("ade@example.com");
});

test("a hanging Resend gives up", async () => {
  const m = await member();
  fakeResend(() => new Promise(() => undefined));
  expect(await sendEmail(mail(m), { timeoutMs: 50 })).toBe("failed");
  expect((await EmailSend.findOne())!.error).toBe("timeout");
});

test("the same dedupeKey is sent once", async () => {
  const m = await member();
  const sent = fakeResend();
  const rs = await Promise.all([sendEmail(mail(m)), sendEmail(mail(m))]);
  expect(rs.sort()).toEqual(["sent", "skipped"]);
  expect(sent).toHaveLength(1);
});

test("marketing needs the right tick; prize emails always go", async () => {
  setBusiness();
  const m = await member({ marketing: true });
  await Member.collection.updateOne({}, { $set: { createdAt: new Date(Date.now() - 864e5) } });
  const sent = fakeResend();
  expect(await sendEmail(mail(m, { kind: "matchday", dedupeKey: "a" }))).toBe("sent");
  expect(await sendEmail(mail(m, { kind: "nights", dedupeKey: "b" }))).toBe("skipped");
  await Member.updateOne({}, { $set: { emailOptOut: true } });
  expect(await sendEmail(mail(m, { kind: "matchday", dedupeKey: "c" }))).toBe("skipped");
  expect(await sendEmail(mail(m, { kind: "winner", dedupeKey: "d" }))).toBe("sent");
  expect(sent).toHaveLength(2);
});

test("in production a missing APP_URL or secret is an error, but joining survives it", async () => {
  fakeResend();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_URL", "");
  vi.stubEnv("UNSUBSCRIBE_SECRET", "");
  vi.stubEnv("SESSION_SECRET", "");
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  expect(await join()).toMatchObject({ welcomeEmail: "failed", preferencesPath: null });
});
