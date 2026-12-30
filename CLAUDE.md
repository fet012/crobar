# Crobar platform — notes for Claude

Scope: **Crobar only** ("The 12–12 Sports Bar", Lagos). One brand per codebase: no `venue` field, no multi-venue code.
`CROBAR-BRIEF.md` is the source of truth for design and scope. It wins over anything else, including older prototypes.

## Hard rules
- **Never add a `/menu` route, rewrite or redirect.** `/menu/` is a static folder in cPanel `public_html` served by Apache. The owner updates it there without rebuilding this app. The button uses the full address `https://crobarlagos.com/menu` (`links.menu` in `lib/venue.config.ts`) with a plain `<a>` (`LinkRow kind="static"`), never `next/link`.
- Fonts come from `next/font/google` only (`app/fonts.ts`), `display: "block"`, `adjustFontFallback: false`. No Google Fonts `<link>` (the CSP blocks it).
- **Never Roboto, never `system-ui` or a bare `sans-serif` as the main font**, including in admin. Stacks live in `tailwind.config.ts`.
- Jost = body/UI. Big Shoulders Display 800/900 = headlines, scoreboard numbers, kick-off times. Graduate = shirt name and number **only**. Cormorant Garamond is not used.
- Colours only from the tokens in `tailwind.config.ts` (brief §3.1). Never `#CDB8EE` or plum shadows (Indigo leftovers).
- Logo: `public/images/crobar-logo.png`, the owner's gold logo on transparent (`venueConfig.logo`; `app/icon.png` and `app/apple-icon.png` are the same logo on a `pitch` square). Only on `pitch`/`pitch-deep`, ≥ 96 px tall, never recoloured or shadowed.
- Venue facts not confirmed by the owner stay `null` in `lib/venue.config.ts`; UI that needs them is hidden.
- Times are always shown in Lagos time via `lib/lagos.ts` (`Intl`, `Africa/Lagos`). Never rely on the server's time zone.
- No small all-caps labels above headings, no gradient washes or glows, no fade-up on scroll, no grids of identical cards.
- Every `lib/*` file with Tailwind class strings must be covered by `content` in `tailwind.config.ts`.
- `'unsafe-eval'` is in the CSP in dev only (`next.config.mjs`).
- The owner runs `npm run build`. At the brief's 🔨 checkpoints, stop and ask them to.

## Where things are
- `app/page.tsx` — links page. `/?from=qr` = venue version, `/` = normal. The scoreboard strip shows the next match staff marked "On the big screen" (`lib/fixtures/onScreen.ts`).
- `components/links/` — `LinkRow`, `ScoreboardStrip`, `PitchMarkings`, icons. `components/Logo.tsx`.
- `lib/ui.ts` — shared class strings (`btnPrimary` etc.).
- `lib/db.ts` (`dbConnect`, `isDuplicateKey`), `lib/rateLimit.ts` (+ `clientIp`: rightmost X-Forwarded-For), `lib/validators.ts` (zod: `text`, `requiredText`, `shirtName`, …), `lib/phone.ts` (E.164, Nigeria first), `lib/tokens.ts` (device tokens; store only the SHA-256), `lib/privacy.ts` (consent versions), `lib/lagos.ts`.
- `app/api/join/route.ts` (HTTP, rate limit) → `lib/joinMember.ts` (member, device, visit) → `lib/draw.ts` (entry only while the draw is on). `lib/joinPage.ts` loads teams from the DB, falling back to the seed list. `lib/device.ts` = the browser's token.
- `components/links/VenueCheckIn.tsx` (only on `/?from=qr`) → `app/api/checkin/route.ts` → `lib/checkIn.ts` → `lib/visits.ts` (`recordVisit`, shared with join). Its inline script shows "Checking you in…" before first paint. `WifiRow` → `app/api/wifi/route.ts`. Shared route helpers: `lib/api.ts`.
- `tests/` — Vitest, `npm test`. Files run in parallel, each with its own database on a throwaway MongoDB (same `MONGOMS_SYSTEM_BINARY` note as `db:check`).
- `lib/email/send.ts` (`sendEmail`: the only way to send; claims `dedupeKey`, checks consent for marketing kinds, never throws) → `lib/email/layout.ts`, `welcome.ts`. `lib/unsubscribe.ts` = signed links (member id, no email address). `lib/preferences.ts` → `/unsubscribe`, `/api/preferences`, `/api/unsubscribe` (POST only).
- `/admin` → `components/admin/AdminApp.tsx` (tabs). Every admin API route is wrapped in `staffRoute()` (`lib/admin/route.ts`); server pages use `currentStaff()`. `lib/staff.ts` = passwords and sessions (needs `SESSION_SECRET`, 32+ characters, no dev fallback). Queries in `lib/admin/`. Class strings in `lib/adminUi.ts`. `lib/deleteMember.ts` removes a member everywhere: extend it when a new collection stores member data.
- Fixtures: `lib/fixtures/feed.ts` (the only file that knows football-data.org) → `sync.ts` (`syncFixtures`, safe to run twice) → `match.ts` (`sameMatch`, `refreshSuppressed`: a hand-added match hides the feed's copy) and `next.ts` (`nextMatch`, `MatchInfo`). `lib/cron.ts` = `cronRoute()` (Bearer `CRON_SECRET`) and `recordRun()` (CronRun log). Admin: `lib/admin/matches.ts`, `components/admin/MatchesTab.tsx`.
- `app/api/health/route.ts` = keep-awake check, called every 2 minutes by cPanel. Public: never return details.
- Match-day emails: `lib/fixtures/matchday.ts` (`sendMatchdayEmails`, the 15-minute job) → `lib/email/matchday.ts` (template) → `sendEmail`. `lib/fixtures/sendTime.ts` = when they're due; `lib/email/ready.ts` = why they're blocked.
- What's on: `app/whats-on/page.tsx` → `lib/whatsOn.ts` (`getWhatsOn`: 14 days of matches and Nights) → `components/whats-on/`. "My team" asks `app/api/my-team/route.ts` for this device's team. `lib/nights.ts` = which dates a Night is on (`nightDates`, `upcomingNights`); `quietDayOnly` weekly Nights skip days with a big-screen match (time not known yet counts).
- Nights email: `lib/nightsJob.ts` (`sendNightsEmails`, `/api/cron/nights`, sends only Mondays 10:00–20:00 Lagos) → `lib/email/nights.ts`. `lib/email/batch.ts` (`emailBatch`) = the paced send loop shared with match-day emails. Admin: `lib/admin/nights.ts`, `components/admin/NightsTab.tsx`.
- Night photos live in the database (`Night.photo`, `select: false`, at most 600 KB, cropped to an 800 px JPEG in the browser), served by `/api/nights/[id]/photo`. Never write uploads to `public/`: they are lost on redeploy.
- `lib/announcement.ts` — text of the popup on the links page; `null` switches it off.
- `models/` — one file per collection (brief §6); `models/index.ts` lists them all. Use `defineModel()` from `models/_shared.ts` for new ones.
- `lib/teams.seed.ts` — launch team list (brief §3.3 draft; Open question 6).
- `scripts/` — `seed:teams`, `db:indexes`, `db:check` (run with tsx; they load `.env.local`).

## Data rules
- Uniqueness is enforced by indexes, never by "check then insert": member email, `{memberId, lagosDate}` on Visit, `dedupeKey` on EmailSend (claim-before-send), `{drawId, memberId}` and `{drawId, phone}` on DrawEntry, device token hashes. Catch `isDuplicateKey`.
- Optional unique fields use a `partialFilterExpression`, not `sparse`, so empty arrays/missing values don't collide.
- In production `autoIndex` is off: run `npm run db:indexes` after adding an index.
- Joining again with a known email signs in on this device only if the phone number matches too, or the device is already theirs (`NotThisMemberError`, 409, one neutral message). It may change shirt and team, never contact details, and never re-subscribes someone who unsubscribed. Don't return stored personal data to the form.
- Device routes: 401 means the browser forgets its token; every other error keeps it. Never return 401 for a server fault.
- Everyone on the bar's Wi-Fi shares one IP: keep per-IP limits on device routes high (`DEVICE_LIMIT`).
- `/` must never call `/api/checkin`.
- Never return a preferences link to a guest who typed an existing member's email: it opens that member's settings.
- Marketing emails can't go out until `legalEntity` and `postalAddress` are set in `lib/venue.config.ts` (`marketingBlocked()`, checked inside `sendEmail`).
- One marketing email per member per Lagos day, never on the day of their welcome email: `emailedToday` plus the unique `EmailSend.capDay` index. Any new marketing kind must go through `sendEmail` with its kind in `MARKETING`. Also at most 4 in 7 days.
- `prefs.nights` is only switched on from the preferences page; the join form's box covers match-day emails only. Don't put Nights in emails to people who only agreed to match-day ones.
- Never tell a guest they're in the draw unless the API returned `draw`.
- While `venueConfig.openingHours` is null, a QR join counts as a visit at any hour.
- Fixtures: when `timeTbc` is true the date is known but the time isn't: never show or email its kick-off. Every guest-facing or email query needs `status: "scheduled"`, `suppressed` not true and `timeTbc` not true. In the feed, only `SCHEDULED` at 00:00 UTC means "no time yet" (the Championship is `SCHEDULED` with real times).
- Feed teams link to ours by exact name or alias, once, then by id (`externalIds.footballData`). This replaces the brief's "Match teams to feed" page: a new team needs the feed's exact name in `aliases`.
- `venueConfig.competitions` includes ELC because West Ham are in the Championship in 2026/27. The feed's free plan has no Europa League, FA Cup or Carabao Cup (403): staff add those by hand in Matches. Only matches with one of our teams are stored, plus every Champions League match (`venueConfig.bigMatches.competitions`).
- Visits never copy contact details; they reference the member.
- `npm run db:check` must pass after any model change. It uses an in-memory MongoDB; set `MONGOMS_SYSTEM_BINARY` to a local `mongod.exe` if the automatic download fails.

## Owner decisions that override the brief (25 Dec 2026)
- Teams: 15 only, 10 Premier League + 5 La Liga (`lib/teams.seed.ts`, `Team.league`). Colour badges with the 3-letter code, never crests.
- Nicknames have no length limit for guests (one letter is fine; `SHIRT_NAME_MAX` = 120 is only an abuse guard).
- Big matches (`venueConfig.bigMatches`: the big 6, Real Madrid, Barcelona, all Champions League) can be posters (`components/whats-on/MatchPoster.tsx`). What's on and the links page (`components/links/BigGames.tsx`) show one matchweek per competition; the next appears when it's over (owner, 29 Dec 2026). `lib/rounds.ts` works out the current one from `Fixture.round` and never hides an earlier match that was moved from another round. `lib/mainMatches.ts` makes every match with a big team a poster (never capped); the rest of those matchweeks are behind "See more matches". Never list later matchweeks, and never put a number on the button. "My team" and the join screen show one match only, the team's next. Two plain club-colour shirts; colours for clubs not on our list are in `lib/fixtures/kits.ts`.
- No jersey draw or winner picking: staff choose who gets a jersey, and how many, by hand (owner, 29 Dec 2026). Don't build one; ignore the brief's step 11 draw. Existing draw code stays switched off.
- `lib/email/log.ts` writes every sent or failed email to `email.log` next to `server.js` (masked address, reason; never keys or email text). Log any new failure path there.
- Two kinds of sign-up (owner, 29 Dec 2026). `/join` (normal link): match-day alerts only, so the alerts box is required, and there's no shirt, code, Wi-Fi or draw. `/join?from=qr`: jersey, code, visit and draw. A member from home has no `shirt`: use `shirtOf()`; at the venue they're offered "Win a free jersey" (`CheckInResponse.jersey`).
- Real Madrid and Barcelona matches always come first (`venueConfig.bigMatches.first`).
- Every member who joined at Crobar has a code (`Member.code`, `lib/memberCode.ts`): nickname and number, "ADE-9", then "ADE-9-2" if it's taken. Unique index, never changes, shown after joining and in the welcome email. For a known email it's shown only on that member's own device. It's guessable: staff must check phone or email before handing over a prize.
- Guests and staff see "Events", never "Nights". The code still says `Night`/`nights` (model, routes, `prefs.nights`): don't rename stored data.
- The links page is a football pitch (`components/links/PitchMarkings.tsx`: grass, centre circle, goal end) over the body's snooker pattern, which must stay visible.
- The nickname field has no help text; "Letters only" shows only after a character a shirt can't carry.
- Join form: full name (one field), email, phone, team dropdown, nickname + shirt number, a required "18+ and Privacy Policy" box, an optional "Tell me when my team plays" box (= match-day email consent). Rules live in `lib/join.ts`, shared with the API.
- At the venue (`/?from=qr`) the main button says "Win a free jersey". The links page has a Photos button (`lib/gallery.ts`).
- No review system: no `/review` page, model, API or admin tab. The links page goes to Crobar's Google page (`links.review`). Ignore brief §4.6 and step 10.
- Wi-Fi details only on `/?from=qr` (owner, 29 Dec 2026): a phone that has joined opens them directly, anyone else gets the join form. On `/` the row is inactive with an "Available at Crobar" tag, for members too.
- What's on has no "Lagos time" line.
- Returning guests see only "Welcome, Ade. Enjoy the game." No visit count or "already checked in" on screen (visits are still logged).
- A "Crobar VAR" (podcast, coming soon) popup shows once per browser, on the first visit to the links page.
- Match-day emails go out only for matches ticked "On the big screen", and the same fan never gets more than one email a day. So the brief's "Change of plan" email is not built: it would nearly always be a second email that day.
- No staff roles: anyone signed in at `/admin` has full access. Ignore the brief's `admin`/`host` split and `requireStaff(role)`.
- Spreadsheets use `write-excel-file`, not the brief's `exceljs` (unmaintained, vulnerable dependencies).
- The owner reviews one step at a time: stop after each step.

## Status
Phase 0, phase 1 and steps 2–9 (join form, `POST /api/join`, returning check-in, members' Wi-Fi sheet, welcome email and preferences page, staff dashboard with Members, Visits, Matches, Nights and Staff, fixtures, match-day emails, What's on and Nights) are done. Step 5 still needs a real Resend account and a test in Gmail and Outlook. Step 10 (Reviews) is dropped. Not built yet: approving shirt names (step 11), "Delete my details" (step 12).
