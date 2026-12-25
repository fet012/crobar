# Crobar platform — notes for Claude

Scope: **Crobar only** ("The 12–12 Sports Bar", Lagos). One brand per codebase: no `venue` field, no multi-venue code.
`CROBAR-BRIEF.md` is the source of truth for design and scope. It wins over anything else, including older prototypes.

## Hard rules
- **Never add a `/menu` route, rewrite or redirect.** `/menu/` is a static folder in cPanel `public_html` served by Apache. The owner updates it there without rebuilding this app. The button uses the full address `https://crobarlagos.com/menu` (`links.menu` in `lib/venue.config.ts`) with a plain `<a>` (`LinkRow kind="static"`), never `next/link`.
- Fonts come from `next/font/google` only (`app/fonts.ts`), `display: "block"`, `adjustFontFallback: false`. No Google Fonts `<link>` (the CSP blocks it).
- **Never Roboto, never `system-ui` or a bare `sans-serif` as the main font**, including in admin. Stacks live in `tailwind.config.ts`.
- Jost = body/UI. Big Shoulders Display 800/900 = headlines, scoreboard numbers, kick-off times. Graduate = shirt name and number **only**. Cormorant Garamond is not used.
- Colours only from the tokens in `tailwind.config.ts` (brief §3.1). Never `#CDB8EE` or plum shadows (Indigo leftovers).
- Logo: `public/brand/crobar-logo.png`, white on transparent, cropped from the owner's PDF. Only on `pitch`/`pitch-deep`, ≥ 96 px tall, never recoloured or shadowed.
- Venue facts not confirmed by the owner stay `null` in `lib/venue.config.ts`; UI that needs them is hidden.
- Times are always shown in Lagos time via `lib/lagos.ts` (`Intl`, `Africa/Lagos`). Never rely on the server's time zone.
- No small all-caps labels above headings, no gradient washes or glows, no fade-up on scroll, no grids of identical cards.
- Every `lib/*` file with Tailwind class strings must be covered by `content` in `tailwind.config.ts`.
- `'unsafe-eval'` is in the CSP in dev only (`next.config.mjs`).
- The owner runs `npm run build`. At the brief's 🔨 checkpoints, stop and ask them to.

## Where things are
- `app/page.tsx` — links page. `/?from=qr` = venue version, `/` = normal. `?demo=1` shows a sample scoreboard strip (design review only; remove once fixtures exist in phase 7).
- `components/links/` — `LinkRow`, `ScoreboardStrip`, `PitchMarkings`, icons. `components/Logo.tsx`.
- `lib/ui.ts` — shared class strings (`btnPrimary` etc.).
- `lib/db.ts` (`dbConnect`, `isDuplicateKey`), `lib/rateLimit.ts` (+ `clientIp`: rightmost X-Forwarded-For), `lib/validators.ts` (zod: `text`, `requiredText`, `shirtName`, …), `lib/phone.ts` (E.164, Nigeria first), `lib/tokens.ts` (device tokens; store only the SHA-256), `lib/privacy.ts` (consent versions), `lib/lagos.ts`.
- `app/api/join/route.ts` (HTTP, rate limit) → `lib/joinMember.ts` (member, device, visit) → `lib/draw.ts` (entry only while the draw is on). `lib/joinPage.ts` loads teams from the DB, falling back to the seed list. `lib/device.ts` = the browser's token.
- `components/links/VenueCheckIn.tsx` (only on `/?from=qr`) → `app/api/checkin/route.ts` → `lib/checkIn.ts` → `lib/visits.ts` (`recordVisit`, shared with join). Its inline script shows "Checking you in…" before first paint. `WifiRow` → `app/api/wifi/route.ts`. Shared route helpers: `lib/api.ts`.
- `tests/` — Vitest, `npm test`. Files run in parallel, each with its own database on a throwaway MongoDB (same `MONGOMS_SYSTEM_BINARY` note as `db:check`).
- `lib/email/send.ts` (`sendEmail`: the only way to send; claims `dedupeKey`, checks consent for marketing kinds, never throws) → `lib/email/layout.ts`, `welcome.ts`. `lib/unsubscribe.ts` = signed links (member id, no email address). `lib/preferences.ts` → `/unsubscribe`, `/api/preferences`, `/api/unsubscribe` (POST only).
- `/admin` → `components/admin/AdminApp.tsx` (tabs). Every admin API route is wrapped in `staffRoute()` (`lib/admin/route.ts`); server pages use `currentStaff()`. `lib/staff.ts` = passwords and sessions (needs `SESSION_SECRET`, 32+ characters, no dev fallback). Queries in `lib/admin/`. Class strings in `lib/adminUi.ts`. `lib/deleteMember.ts` removes a member everywhere: extend it when a new collection stores member data.
- `lib/announcement.ts` — text of the popup on the links page; `null` switches it off.
- `models/` — one file per collection (brief §6); `models/index.ts` lists them all. Use `defineModel()` from `models/_shared.ts` for new ones.
- `lib/teams.seed.ts` — launch team list (brief §3.3 draft; Open question 6).
- `scripts/` — `seed:teams`, `db:indexes`, `db:check` (run with tsx; they load `.env.local`).

## Data rules
- Uniqueness is enforced by indexes, never by "check then insert": member email, `{memberId, lagosDate}` on Visit, `dedupeKey` on EmailSend (claim-before-send), `{drawId, memberId}` and `{drawId, phone}` on DrawEntry, device token hashes. Catch `isDuplicateKey`.
- Optional unique fields use a `partialFilterExpression`, not `sparse`, so empty arrays/missing values don't collide.
- In production `autoIndex` is off: run `npm run db:indexes` after adding an index.
- Joining again with a known email signs in on this device: it may change shirt and team, never contact details, and never re-subscribes someone who unsubscribed. Don't return stored personal data to the form.
- Device routes: 401 means the browser forgets its token; every other error keeps it. Never return 401 for a server fault.
- Everyone on the bar's Wi-Fi shares one IP: keep per-IP limits on device routes high (`DEVICE_LIMIT`).
- `/` must never call `/api/checkin`.
- Never return a preferences link to a guest who typed an existing member's email: it opens that member's settings.
- Marketing emails can't go out until `legalEntity` and `postalAddress` are set in `lib/venue.config.ts` (add that check with step 8).
- Never tell a guest they're in the draw unless the API returned `draw`.
- While `venueConfig.openingHours` is null, a QR join counts as a visit at any hour.
- Visits never copy contact details; they reference the member.
- `npm run db:check` must pass after any model change. It uses an in-memory MongoDB; set `MONGOMS_SYSTEM_BINARY` to a local `mongod.exe` if the automatic download fails.

## Owner decisions that override the brief (25 Dec 2026)
- Teams: 15 only, 10 Premier League + 5 La Liga (`lib/teams.seed.ts`, `Team.league`). Colour badges with the 3-letter code, never crests.
- Join form: full name (one field), email, phone, team dropdown, nickname + shirt number, a required "18+ and Privacy Policy" box, an optional "Tell me when my team plays" box (= match-day email consent). Rules live in `lib/join.ts`, shared with the API.
- At the venue (`/?from=qr`) the main button says "Win a free jersey". The links page has a Photos button (`lib/gallery.ts`).
- Returning guests see only "Welcome, Ade. Enjoy the game." No visit count or "already checked in" on screen (visits are still logged).
- A "Crobar VAR" (podcast, coming soon) popup shows once per browser, on the first visit to the links page.
- No staff roles: anyone signed in at `/admin` has full access. Ignore the brief's `admin`/`host` split and `requireStaff(role)`.
- Spreadsheets use `write-excel-file`, not the brief's `exceljs` (unmaintained, vulnerable dependencies).
- The owner reviews one step at a time: stop after each step.

## Status
Phase 0, phase 1 and steps 2–6 (join form, `POST /api/join`, returning check-in, members' Wi-Fi sheet, welcome email and preferences page, staff dashboard with Members, Visits and Staff) are done. Step 5 still needs a real Resend account and a test in Gmail and Outlook. Next: step 7, fixtures. Not built yet: approving shirt names (step 11), retrying failed emails (step 8), "next match" in the welcome email and on the join success screen (step 7), "Delete my details" (step 12). `/whats-on` and `/review` still return the 404 page.
