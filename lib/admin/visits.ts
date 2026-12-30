import { Fixture } from "@/models/Fixture";
import { Member } from "@/models/Member";
import { Team } from "@/models/Team";
import { Visit } from "@/models/Visit";
import { datesInRange, eachDate, weekdayOf, type Range } from "../dateRange";
import { PAGE_SIZE } from "./members";

export type VisitRow = {
  id: string;
  memberId: string;
  name: string;
  phone: string;
  team: string;
  date: string;
  at: string;
  method: "join" | "token" | "staff";
  /** 3 = their 3rd visit ever. */
  nth: number;
};
type Split = { visits: number; days: number };
export type VisitsResponse = {
  rows: VisitRow[];
  total: number;
  pages: number;
  match: Split;
  quiet: Split;
  /** Monday first. */
  weekdays: { match: number; quiet: number }[];
};

function between(range: Range, now: Date) {
  const { from, to } = datesInRange(range, now);
  return { lagosDate: { ...(from ? { $gte: from } : {}), $lte: to } };
}

async function rowsFor(range: Range, now: Date, page?: number): Promise<VisitRow[]> {
  const q = Visit.find(between(range, now)).sort({ at: -1, _id: -1 });
  const visits = await (page ? q.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE) : q).lean();
  const ids = Array.from(new Set(visits.map((v) => String(v.memberId))));
  const [members, teams, history] = await Promise.all([
    Member.find({ _id: { $in: ids } }, { fullName: 1, phone: 1, teamId: 1 }).lean(),
    Team.find({}, { shortName: 1 }).lean(),
    Visit.find({ memberId: { $in: ids } }, { memberId: 1, lagosDate: 1 }).sort({ lagosDate: 1 }).lean(),
  ]);
  const memberOf = new Map(members.map((m) => [String(m._id), m]));
  const teamOf = new Map(teams.map((t) => [String(t._id), t.shortName]));
  // One visit per day, in date order, so a visit's position in the list is its number.
  const datesOf = new Map<string, string[]>();
  for (const h of history) {
    const k = String(h.memberId);
    if (!datesOf.get(k)?.push(h.lagosDate)) datesOf.set(k, [h.lagosDate]);
  }
  return visits.map((v) => {
    const m = memberOf.get(String(v.memberId));
    return {
      id: String(v._id),
      memberId: String(v.memberId),
      name: m?.fullName ?? "Deleted member",
      phone: m?.phone ?? "",
      team: m ? (teamOf.get(String(m.teamId)) ?? "") : "",
      date: v.lagosDate,
      at: v.at.toISOString(),
      method: v.method,
      nth: (datesOf.get(String(v.memberId))?.indexOf(v.lagosDate) ?? 0) + 1,
    };
  });
}

export async function listVisits(range: Range, page: number, now = new Date()): Promise<VisitsResponse> {
  const match = between(range, now);
  const [rows, perDay] = await Promise.all([
    rowsFor(range, now, page),
    Visit.aggregate<{ _id: string; n: number }>([{ $match: match }, { $group: { _id: "$lagosDate", n: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  const { from, to } = datesInRange(range, now);
  const days = eachDate(from ?? perDay[0]?._id ?? to, to);
  const matchDays = new Set(
    await Fixture.distinct("lagosDate", {
      lagosDate: { $gte: days[0], $lte: to },
      status: { $in: ["scheduled", "finished"] },
      suppressed: { $ne: true },
    }),
  );
  const countOf = new Map(perDay.map((d) => [d._id, d.n]));
  const out = { match: { visits: 0, days: 0 }, quiet: { visits: 0, days: 0 } };
  const weekdays = Array.from({ length: 7 }, () => ({ match: 0, quiet: 0 }));
  for (const d of days) {
    const kind = matchDays.has(d) ? "match" : "quiet";
    const n = countOf.get(d) ?? 0;
    out[kind].days++;
    out[kind].visits += n;
    weekdays[weekdayOf(d)][kind] += n;
  }
  const total = out.match.visits + out.quiet.visits;
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), ...out, weekdays };
}

export const visitsForExport = (range: Range, now = new Date()) => rowsFor(range, now);

export type MemberVisit = { id: string; at: string; method: VisitRow["method"]; nth: number };

/** Everything one member has logged, newest first. At most one a day, so the list stays short. */
export async function visitsOf(memberId: string): Promise<MemberVisit[]> {
  const visits = await Visit.find({ memberId }, { at: 1, method: 1 }).sort({ lagosDate: 1 }).lean();
  return visits.map((v, i) => ({ id: String(v._id), at: v.at.toISOString(), method: v.method, nth: i + 1 })).reverse();
}
