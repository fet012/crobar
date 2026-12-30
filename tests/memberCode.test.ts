import { afterEach, expect, test, vi } from "vitest";
import { listMembers, memberFilters } from "@/lib/admin/members";
import { sendWelcome } from "@/lib/email/welcome";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { Member } from "@/models";
import { fakeResend, joinBody, useTestDb } from "./testDb";

useTestDb("member_code");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const join = (n: number, over: Record<string, unknown> = {}, deviceToken?: string) =>
  joinMember(joinSchema.parse(joinBody({ email: `m${n}@example.com`, phone: `080312340${10 + n}`, ...over })), { deviceToken });

test("the code is the nickname and number, on screen and in the welcome email", async () => {
  const sent = fakeResend();
  expect((await join(1)).code).toBe("ADE-9");
  expect(sent[0].body.text).toContain("Your Crobar code: ADE-9");
  expect(sent[0].body.html).toContain("ADE-9");
});

test("the same name and number gets the next free code", async () => {
  expect([(await join(1)).code, (await join(2)).code, (await join(3)).code]).toEqual(["ADE-9", "ADE-9-2", "ADE-9-3"]);
  expect((await join(4, { shirtNumber: "99" })).code).toBe("ADE-99");
});

test("spaces and marks are left out, and a long nickname is shortened", async () => {
  expect((await join(1, { shirtName: "O'Neil Jr." })).code).toBe("ONEILJR-9");
  expect((await join(2, { shirtName: "The greatest striker in Lagos" })).code).toBe("THEGREATESTS-9");
});

test("eight people wanting the same code at once all get their own", async () => {
  const codes = (await Promise.all(Array.from({ length: 8 }, (_, i) => join(i)))).map((r) => r.code);
  expect(new Set(codes).size).toBe(8);
  expect(await Member.countDocuments()).toBe(8);
});

test("the code never changes, and is shown again only on the member's own phone", async () => {
  const { deviceToken } = await join(1);
  expect((await join(1, { shirtName: "KING", shirtNumber: "10" }, deviceToken)).code).toBe("ADE-9");
  expect((await join(1, { shirtName: "KING" })).code).toBeNull(); // someone typing their email elsewhere
  expect((await Member.findOne())!.code).toBe("ADE-9");
});

test("someone who joined before codes existed gets one, from their own shirt", async () => {
  const sent = fakeResend();
  await join(1);
  await Member.updateOne({}, { $unset: { code: 1 } });
  await join(1, { shirtName: "STRANGER" });
  expect((await Member.findOne())!.code).toBe("ADE-9");
  await Member.updateOne({}, { $unset: { code: 1 } });
  await sendWelcome((await Member.findOne())!._id, false, { again: true });
  expect(sent.at(-1)!.body.text).toMatch(/Your Crobar code: STRANGER-9/);
});

test("staff can find a member by code", async () => {
  await join(1);
  await join(2, { shirtName: "KING" });
  const { rows } = await listMembers(memberFilters.parse({ q: "king-9" }));
  expect(rows.map((r) => r.code)).toEqual(["KING-9"]);
});
