import type { FilterQuery } from "mongoose";
import { z } from "zod";
import { Member, type MemberDoc } from "@/models/Member";
import { Team } from "@/models/Team";

export const PAGE_SIZE = 50;

const blank = (v: unknown) => (v === "" ? undefined : v);
export const memberFilters = z.object({
  q: z.preprocess(blank, z.string().trim().max(100).optional()),
  team: z.preprocess(blank, z.string().max(40).optional()),
  source: z.preprocess(blank, z.enum(["qr", "home"]).optional()),
  emails: z.preprocess(blank, z.enum(["on", "off"]).optional()),
  shirt: z.preprocess(blank, z.enum(["pending", "approved", "rejected"]).optional()),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type MemberFilters = z.output<typeof memberFilters>;

export type MemberRow = {
  id: string;
  name: string;
  code: string;
  phone: string;
  email: string;
  team: string;
  /** null = joined from home, no jersey. */
  shirt: { name: string; number: number; status: string } | null;
  source: "qr" | "home";
  visits: number;
  lastVisit: string | null;
  joined: string;
  matchday: boolean;
  nights: boolean;
  unsubscribed: boolean;
  welcomeEmail: string;
};
export type TeamCount = { slug: string; name: string; count: number };
export type MembersResponse = { rows: MemberRow[]; total: number; pages: number; teams: TeamCount[] };

const EMAILS_ON = { emailOptOut: { $ne: true }, $or: [{ "prefs.matchday": true }, { "prefs.nights": true }] };

/** Everything except the team, so the team counts can use it too. */
function where(f: MemberFilters): FilterQuery<MemberDoc> {
  const and: FilterQuery<MemberDoc>[] = [];
  if (f.q) {
    const text = new RegExp(f.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const or: FilterQuery<MemberDoc>[] = [{ fullName: text }, { email: text }, { code: text }];
    // "0803 123" and "+234 803" both find +234803…
    if (/^[\d\s()+-]+$/.test(f.q)) {
      const digits = f.q.replace(/\D/g, "").replace(/^0/, "");
      if (digits) or.push({ phone: new RegExp(digits) });
    }
    and.push({ $or: or });
  }
  if (f.source) and.push({ source: f.source });
  if (f.shirt) and.push({ "shirt.status": f.shirt });
  if (f.emails) and.push(f.emails === "on" ? EMAILS_ON : { $nor: [EMAILS_ON] });
  return and.length ? { $and: and } : {};
}

async function findMembers(f: MemberFilters) {
  const teams = await Team.find({}, { slug: 1, name: 1, shortName: 1 }).sort({ sort: 1 }).lean();
  const base = where(f);
  const team = f.team ? teams.find((t) => t.slug === f.team) : undefined;
  // An unknown team matches nobody rather than everybody.
  const query: FilterQuery<MemberDoc> = f.team ? { $and: [base, { teamId: team?._id ?? null }] } : base;
  return { teams, base, query, teamOf: new Map(teams.map((t) => [String(t._id), t])) };
}

export async function listMembers(f: MemberFilters): Promise<MembersResponse> {
  const { teams, base, query, teamOf } = await findMembers(f);
  const [docs, total, counts] = await Promise.all([
    Member.find(query, { deviceTokens: 0 })
      .sort({ createdAt: -1, _id: -1 })
      .skip((f.page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Member.countDocuments(query),
    Member.aggregate<{ _id: unknown; n: number }>([{ $match: base }, { $group: { _id: "$teamId", n: { $sum: 1 } } }]),
  ]);
  const countOf = new Map(counts.map((c) => [String(c._id), c.n]));
  return {
    total,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    teams: teams
      .map((t) => ({ slug: t.slug, name: t.shortName, count: countOf.get(String(t._id)) ?? 0 }))
      .sort((a, b) => b.count - a.count),
    rows: docs.map((m) => ({
      id: String(m._id),
      name: m.fullName,
      code: m.code ?? "",
      phone: m.phone,
      email: m.email,
      team: teamOf.get(String(m.teamId))?.slug ?? "",
      shirt: m.shirt?.name ? { name: m.shirt.name, number: m.shirt.number ?? 0, status: m.shirt.status ?? "pending" } : null,
      source: m.source,
      visits: m.visitCount ?? 0,
      lastVisit: m.lastVisitAt?.toISOString() ?? null,
      joined: m.createdAt.toISOString(),
      matchday: !!m.prefs?.matchday && !m.emailOptOut,
      nights: !!m.prefs?.nights && !m.emailOptOut,
      unsubscribed: !!m.emailOptOut,
      welcomeEmail: m.welcomeEmail ?? "pending",
    })),
  };
}

/** Every member matching the filters, for the spreadsheet. */
export async function membersForExport(f: MemberFilters) {
  const { query, teamOf } = await findMembers(f);
  const docs = await Member.find(query, { deviceTokens: 0 }).sort({ createdAt: -1 }).lean();
  return docs.map((m) => ({ ...m, team: teamOf.get(String(m.teamId))?.name ?? "" }));
}
