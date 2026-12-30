import writeExcelFile, { type SheetData } from "write-excel-file/node";
import { z } from "zod";
import { memberFilters, membersForExport } from "@/lib/admin/members";
import { badRequest, staffRoute } from "@/lib/admin/route";
import { visitsForExport } from "@/lib/admin/visits";
import { toCsv } from "@/lib/csv";
import { RANGES } from "@/lib/dateRange";
import { formatDateTime, lagosDate } from "@/lib/lagos";
import { ExportLog } from "@/models/ExportLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const kindOf = z.enum(["members", "visits"]);
const METHOD = { join: "Joined", token: "QR scan", staff: "Logged by staff" };

/** Downloads whatever the filters on screen show. Every export is logged with who did it. */
export const GET = staffRoute("export", async (req, staff) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const kind = kindOf.safeParse(params.kind);
  const now = new Date();
  let file: BodyInit, rows: number, type: string, ext: string;

  if (kind.data === "members") {
    const f = memberFilters.safeParse(params);
    if (!f.success) return badRequest();
    const members = await membersForExport(f.data);
    rows = members.length;
    const yes = (v: unknown) => (v ? "Yes" : "No");
    const when = (d?: Date | null) => (d ? formatDateTime(d) : "");
    const columns: [string, number, (m: (typeof members)[number]) => string | number][] = [
      ["Name", 26, (m) => m.fullName],
      ["Crobar code", 16, (m) => m.code ?? ""],
      ["Email", 30, (m) => m.email],
      ["Phone", 18, (m) => m.phone],
      ["Team", 20, (m) => m.team],
      ["Shirt name", 14, (m) => m.shirt?.name ?? ""],
      ["Shirt number", 13, (m) => String(m.shirt?.number ?? "")],
      ["Source", 10, (m) => (m.source === "qr" ? "At Crobar" : "Home")],
      ["Joined (Lagos)", 20, (m) => when(m.createdAt)],
      ["Visits", 8, (m) => m.visitCount ?? 0],
      ["Last visit", 20, (m) => when(m.lastVisitAt)],
      ["Match-day emails", 17, (m) => yes(m.prefs?.matchday && !m.emailOptOut)],
      ["Events emails", 14, (m) => yes(m.prefs?.nights && !m.emailOptOut)],
      ["Unsubscribed", 14, (m) => yes(m.emailOptOut)],
      ["Privacy version", 16, (m) => m.consent?.privacyVersion ?? ""],
      ["Marketing consent at", 20, (m) => when(m.consent?.marketingAt)],
    ];
    const sheet: SheetData = [
      columns.map(([title]) => ({ value: title, type: String, fontWeight: "bold" as const })),
      ...members.map((m) =>
        columns.map(([, , value]) => {
          const v = value(m);
          // "@" = text, or Excel turns phone numbers into 2.34803E+12.
          return typeof v === "number" ? { value: v, type: Number } : { value: v, type: String, format: "@" };
        }),
      ),
    ];
    const buffer = await writeExcelFile(sheet, { sheet: "Members", columns: columns.map(([, width]) => ({ width })), stickyRowsCount: 1 }).toBuffer();
    file = new Uint8Array(buffer);
    type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    ext = "xlsx";
  } else if (kind.data === "visits") {
    const range = z.enum(RANGES).safeParse(params.range);
    if (!range.success) return badRequest();
    const visits = await visitsForExport(range.data, now);
    rows = visits.length;
    file = toCsv([
      ["When (Lagos)", "Name", "Phone", "Team", "How", "Visit number"],
      ...visits.map((v) => [formatDateTime(new Date(v.at)), v.name, v.phone, v.team, METHOD[v.method], v.nth]),
    ]);
    type = "text/csv; charset=utf-8";
    ext = "csv";
  } else {
    return badRequest();
  }

  await ExportLog.create({ by: staff._id, kind: kind.data, rows, at: now });
  return new Response(file, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="crobar-${kind.data}-${lagosDate(now)}.${ext}"`,
      "Cache-Control": "no-store",
    },
  });
});
