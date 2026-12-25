import { z } from "zod";
import { CronRun } from "@/models/CronRun";
import { Member } from "@/models/Member";
import { Night } from "@/models/Night";
import { marketingBlocked } from "../email/ready";
import { lagosDate, lagosTime } from "../lagos";
import { bigScreenDays, nightDates } from "../nights";
import { WANTS_NIGHTS } from "../nightsJob";
import { sha256 } from "../tokens";
import { hhmm, isoDate, requiredText, text } from "../validators";
import { WHATS_ON_DAYS } from "../whatsOn";

export type NightRow = {
  id: string;
  title: string;
  description: string;
  /** One of these two is set. */
  date: string | null;
  weekday: number | null;
  startTime: string;
  image: string | null;
  quietDayOnly: boolean;
  active: boolean;
  /** A one-off whose day has gone. */
  over: boolean;
  /** Its next day on the What's on page (a one-off's date even if it's further ahead), or null. */
  next: string | null;
};
export type NightsResponse = {
  rows: NightRow[];
  /** Members who want the Monday email. */
  subscribers: number;
  /** Why it can't be sent yet, if it can't. */
  emailsBlocked: string | null;
  lastEmailFailed: boolean;
};

export async function listNights(now = new Date()): Promise<NightsResponse> {
  const today = lagosDate(now);
  const [nights, matchDays, subscribers, last] = await Promise.all([
    Night.find().sort({ createdAt: -1 }).limit(200).lean(),
    bigScreenDays(today, WHATS_ON_DAYS),
    Member.countDocuments(WANTS_NIGHTS),
    CronRun.findOne({ job: "nights" }).sort({ at: -1 }).lean(),
  ]);
  const rows = nights.map((n) => {
    const over = !!n.date && n.date < today;
    return {
      id: String(n._id),
      title: n.title,
      description: n.description ?? "",
      date: n.date ?? null,
      weekday: n.weekday ?? null,
      startTime: n.startTime,
      image: n.image ?? null,
      quietDayOnly: !!n.quietDayOnly,
      active: !!n.active,
      over,
      next: n.date ? (over ? null : n.date) : (nightDates(n, today, WHATS_ON_DAYS, matchDays)[0] ?? null),
    };
  });
  // Soonest first; the ones that are over go last.
  const order = (r: NightRow) => `${r.over ? 1 : 0}${r.next ?? "9999"}${r.startTime}`;
  return {
    rows: rows.sort((a, b) => order(a).localeCompare(order(b))),
    subscribers,
    emailsBlocked: marketingBlocked(),
    lastEmailFailed: !!last && !last.ok,
  };
}

/** The browser shrinks photos to an 800 px square first, which is well under this. */
const MAX_PHOTO = 600_000;
/** Room for the photo as base64, plus the other fields. */
export const MAX_NIGHT_BODY = Math.ceil(MAX_PHOTO * 1.4);

const photo = z
  .string()
  .max(MAX_NIGHT_BODY)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
  .transform((s) => Buffer.from(s.slice(s.indexOf(",") + 1), "base64"))
  .refine((b) => b.length <= MAX_PHOTO && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff);

export const nightSchema = z
  .object({
    title: requiredText(60, "Give the Night a name."),
    description: text(200),
    date: isoDate.refine((d) => {
      const t = lagosTime(d, "12:00");
      return !Number.isNaN(t.getTime()) && lagosDate(t) === d;
    }).optional(),
    weekday: z.number().int().min(0).max(6).optional(),
    startTime: hhmm,
    quietDayOnly: z.boolean().default(false),
    /** A new photo, null to remove it, or left out to keep it as it is. */
    photo: photo.nullable().optional(),
  })
  .refine((v) => (v.date === undefined) !== (v.weekday === undefined), { path: ["date"] });

export function nightError(e: z.ZodError): string {
  const issue = e.issues[0];
  switch (issue?.path[0]) {
    case "title":
      return issue.code === "too_big" ? "Keep the name to 60 characters." : issue.code === "invalid_type" ? "Give the Night a name." : issue.message;
    case "description":
      return issue.code === "too_big" ? "Keep the description to 200 characters." : "Check the description. It can’t contain < or >.";
    case "date":
    case "weekday":
      return "Pick a date, or a day of the week.";
    case "startTime":
      return "Check the start time.";
    case "photo":
      return "That photo couldn’t be used. Try another one.";
    default:
      return "Check the Night and try again.";
  }
}

/** Add a Night, or change one (`id`). "past" = its date has gone. null = there's nothing to change. */
export async function saveNight(v: z.output<typeof nightSchema>, { id, now = new Date() }: { id?: string; now?: Date }): Promise<"saved" | "past" | null> {
  if (v.date && v.date < lagosDate(now)) return "past";
  const n = id ? await Night.findById(id) : new Night();
  if (!n) return null;
  n.set({
    title: v.title,
    description: v.description ?? "",
    date: v.date,
    weekday: v.weekday,
    startTime: v.startTime,
    // Staff picked a one-off's date themselves, match or no match.
    quietDayOnly: v.weekday !== undefined && v.quietDayOnly,
  });
  if (v.photo !== undefined) {
    n.set({
      photo: v.photo ?? undefined,
      image: v.photo ? `/api/nights/${n._id}/photo?v=${sha256(v.photo.toString("base64")).slice(0, 12)}` : undefined,
    });
  }
  await n.save();
  return "saved";
}
