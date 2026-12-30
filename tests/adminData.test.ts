import { strFromU8, unzipSync } from "fflate";
import { afterEach, expect, test, vi } from "vitest";
import { GET as exportFile } from "@/app/api/admin/export/route";
import { DELETE as removeMember, GET as members } from "@/app/api/admin/members/route";
import { POST as welcome } from "@/app/api/admin/members/welcome/route";
import { GET as visits, POST as logVisit } from "@/app/api/admin/visits/route";
import { csvCell } from "@/lib/csv";
import { datesInRange } from "@/lib/dateRange";
import { joinSchema } from "@/lib/join";
import { joinMember } from "@/lib/joinMember";
import { lagosDate } from "@/lib/lagos";
import { sha256 } from "@/lib/tokens";
import { Draw, DrawEntry, EmailSend, Erasure, ExportLog, Fixture, Member, Visit } from "@/models";
import { fakeResend, joinBody, signIn, useTestDb } from "./testDb";

useTestDb("admin_data");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const DAY = 864e5;
const day = (ago: number) => lagosDate(new Date(Date.now() - ago * DAY));
const join = async (over: Record<string, unknown> = {}, now = new Date()) => {
  await joinMember(joinSchema.parse(joinBody(over)), { now });
  return (await Member.findOne({ email: over.email ?? "ade@example.com" }))!;
};
const three = async () => {
  await join();
  await join({ email: "bola@example.com", fullName: "Bola Ade-Ojo", phone: "08099999999", teamSlug: "chelsea", from: "home", marketing: true });
  await join({ email: "c@example.com", fullName: "Chi (VIP)", phone: "08088888888" });
};

test("search finds people by name, email and phone as typed in Lagos", async () => {
  const { req } = await signIn();
  await three();
  const names = async (q: string) =>
    (await (await members(req(`members?q=${encodeURIComponent(q)}`))).json()).rows.map((r: { name: string }) => r.name).sort();
  expect(await names("bola")).toEqual(["Bola Ade-Ojo"]);
  expect(await names("C@EXAMPLE")).toEqual(["Chi (VIP)"]);
  expect(await names("0803 123 4567")).toEqual(["Ade Bello"]);
  expect(await names("+234 809")).toEqual(["Bola Ade-Ojo"]);
  expect(await names("(vip")).toEqual(["Chi (VIP)"]);
  expect(await names(".*")).toEqual([]);
});

test("filters work and the team counts add up to everyone", async () => {
  const { req } = await signIn();
  await three();
  const get = async (qs: string) => (await members(req(`members?${qs}`))).json();
  const all = await get("");
  expect(all.total).toBe(3);
  expect(all.teams.reduce((n: number, t: { count: number }) => n + t.count, 0)).toBe(3);
  expect(all.teams[0]).toMatchObject({ slug: "arsenal", count: 2 });
  const chelsea = await get("team=chelsea");
  expect(chelsea.total).toBe(1);
  expect(chelsea.teams.reduce((n: number, t: { count: number }) => n + t.count, 0)).toBe(3);
  expect((await get("source=home")).total).toBe(1);
  expect((await get("emails=on")).total).toBe(1);
  expect((await get("emails=off")).total).toBe(2);
  expect((await get("shirt=pending")).total).toBe(2);
  expect(JSON.stringify(all)).not.toContain("deviceTokens");
});

test("junk filters are refused", async () => {
  const { req } = await signIn();
  expect((await members(req("members?source=x"))).status).toBe(400);
  expect((await visits(req("visits?range=x"))).status).toBe(400);
});

test("pages hold 50 members", async () => {
  const { req } = await signIn();
  const one = await join();
  const { _id: _, ...rest } = one.toObject();
  await Member.insertMany(Array.from({ length: 54 }, (_, i) => ({ ...rest, deviceTokens: [], email: `m${i}@example.com`, code: `ADE-9-${i + 2}` })));
  const p2 = await (await members(req("members?page=2"))).json();
  expect(p2).toMatchObject({ total: 55, pages: 2 });
  expect(p2.rows).toHaveLength(5);
});

test("deleting a member removes their data and leaves proof", async () => {
  const { req, id } = await signIn();
  const sent = fakeResend();
  const m = await join();
  const [open, drawn] = await Draw.create([
    { name: "A", opensAt: new Date(), endsAt: new Date(), status: "open", rulesVersion: "1" },
    { name: "B", opensAt: new Date(), endsAt: new Date(), status: "drawn", rulesVersion: "1" },
  ]);
  await DrawEntry.create({ drawId: open._id, memberId: m._id, phone: m.phone });
  await DrawEntry.create({ drawId: drawn._id, memberId: m._id, phone: m.phone });
  expect((await removeMember(req(`members?id=${m._id}`, "DELETE"))).status).toBe(200);
  expect(await Member.countDocuments()).toBe(0);
  expect(await Visit.countDocuments()).toBe(0);
  const left = await DrawEntry.find().lean();
  expect(left).toHaveLength(1);
  expect(left[0].drawId).toEqual(drawn._id);
  expect(left[0].phone).not.toContain("234");
  expect(await EmailSend.countDocuments({ memberId: m._id })).toBe(0);
  expect(await Erasure.findOne().lean()).toMatchObject({ emailHash: sha256("ade@example.com"), phoneHash: sha256(m.phone), by: id });
  expect(sent.at(-1)!.body.subject).toBe("Your details have been deleted");
  expect(sent.at(-1)!.body.html).not.toContain("/unsubscribe");
  expect((await removeMember(req(`members?id=${m._id}`, "DELETE"))).status).toBe(404);
});

test("the welcome email can be sent again", async () => {
  const { req } = await signIn();
  const sent = fakeResend();
  const m = await join();
  expect((await welcome(req("members/welcome", "POST", { id: String(m._id) }))).status).toBe(200);
  expect(sent).toHaveLength(2);
});

test("staff can log a visit, once a day", async () => {
  const { req, id } = await signIn();
  const m = await join({ from: "home" });
  const log = async () => (await logVisit(req("visits", "POST", { memberId: String(m._id) }))).json();
  expect(await log()).toEqual({ logged: true });
  expect(await log()).toEqual({ logged: false });
  const v = (await Visit.findOne())!;
  expect(v.method).toBe("staff");
  expect(String(v.loggedBy)).toBe(id);
  expect((await Member.findOne())!.visitCount).toBe(1);
});

test("date ranges are Lagos days", () => {
  const now = new Date("2027-01-10T23:30:00Z"); // already the 11th in Lagos
  expect(datesInRange("today", now)).toEqual({ from: "2027-01-11", to: "2027-01-11" });
  expect(datesInRange("yesterday", now)).toEqual({ from: "2027-01-10", to: "2027-01-10" });
  expect(datesInRange("7d", now)).toEqual({ from: "2027-01-05", to: "2027-01-11" });
  expect(datesInRange("all", now)).toEqual({ from: null, to: "2027-01-11" });
});

test("visits: numbering, ranges, and match days against quiet days", async () => {
  const { req } = await signIn();
  const m = await join({}, new Date(Date.now() - 2 * DAY));
  await join({}, new Date(Date.now() - 1 * DAY));
  await join({}, new Date());
  await join({ email: "b@example.com", phone: "08099999999" }, new Date());
  await Fixture.create({ source: "manual", competition: { name: "PL" }, homeName: "A", awayName: "B", kickoffAt: new Date() });
  await Fixture.create({ source: "manual", competition: { name: "PL" }, homeName: "A", awayName: "B", kickoffAt: new Date(Date.now() - DAY), status: "postponed" });
  const get = async (r: string) => (await visits(req(`visits?range=${r}`))).json();
  const week = await get("7d");
  expect(week.total).toBe(4);
  expect(week.match).toEqual({ visits: 2, days: 1 });
  expect(week.quiet).toEqual({ visits: 2, days: 6 });
  expect(week.weekdays.reduce((n: number, d: { match: number; quiet: number }) => n + d.match + d.quiet, 0)).toBe(4);
  const mine = week.rows.filter((r: { memberId: string }) => r.memberId === String(m._id)).map((r: { nth: number; date: string }) => [r.date, r.nth]);
  expect(mine).toEqual([[day(0), 3], [day(1), 2], [day(2), 1]]);
  expect((await get("yesterday")).total).toBe(1);
  const today = await get("today");
  expect(today.rows.find((r: { memberId: string }) => r.memberId === String(m._id)).nth).toBe(3);
  expect((await get("all")).quiet.days).toBe(2);
});

test("the members spreadsheet keeps phone numbers as text and is logged", async () => {
  const { req, id } = await signIn();
  await three();
  const res = await exportFile(req("export?kind=members&team=arsenal"));
  expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="crobar-members-\d{4}-\d{2}-\d{2}\.xlsx"/);
  const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
  const xml = Object.entries(files).filter(([n]) => n.endsWith(".xml")).map(([, b]) => strFromU8(b)).join("");
  expect(xml).toContain("+2348031234567");
  expect(xml).toContain("Chi (VIP)");
  expect(xml).not.toContain("Bola");
  expect(xml).not.toMatch(/<v>2348031234567<\/v>/);
  const log = (await ExportLog.findOne().lean())!;
  expect(log).toMatchObject({ kind: "members", rows: 2 });
  expect(String(log.by)).toBe(id);
});

test("the visits CSV opens safely in Excel", async () => {
  const { req } = await signIn();
  await join({ fullName: "=HYPERLINK(1), x" });
  const res = await exportFile(req("export?kind=visits&range=all"));
  const bytes = new Uint8Array(await res.arrayBuffer());
  expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]); // so Excel reads names like Atlético
  expect(new TextDecoder().decode(bytes)).toContain(`"'=HYPERLINK(1), x",+2348031234567`);
  expect(await ExportLog.countDocuments({ kind: "visits", rows: 1 })).toBe(1);
});

test("CSV cells", () => {
  expect(csvCell("@cmd")).toBe("'@cmd");
  expect(csvCell("-1")).toBe("'-1");
  expect(csvCell("+2348031234567")).toBe("+2348031234567");
  expect(csvCell('a "b"')).toBe('"a ""b"""');
  expect(csvCell(null)).toBe("");
});

test("one member's whole visit history, newest first", async () => {
  const { req } = await signIn();
  const m = await join({}, new Date(Date.now() - 40 * DAY));
  await join({}, new Date(Date.now() - 3 * DAY));
  await logVisit(req("visits", "POST", { memberId: String(m._id) }));
  await join({ email: "other@example.com", phone: "08099999999" });
  const { visits: list } = await (await visits(req(`visits?memberId=${m._id}`))).json();
  expect(list.map((v: { nth: number; method: string }) => [v.nth, v.method])).toEqual([[3, "staff"], [2, "join"], [1, "join"]]);
  expect((await visits(req("visits?memberId=x"))).status).toBe(400);
  expect((await visits(new Request("http://localhost/api/admin/visits?memberId=" + m._id))).status).toBe(401);
});
