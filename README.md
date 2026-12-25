# Crobar

The mobile web app for Crobar, the 12–12 Sports Bar in Lagos: links page, match-day sign-up with a live jersey, returning-guest check-in, match-day emails and a staff dashboard. Full scope and design: [CROBAR-BRIEF.md](CROBAR-BRIEF.md).

**Current state: step 6.** The links page, the join form with the live jersey, automatic check-in for returning phones at the venue, Wi-Fi details for members, the welcome email, the email preferences page and the staff dashboard (`/admin`: members, visits, staff, downloads). No fixtures or match-day emails yet.

## Run it

Requires Node.js (match the version on the cPanel server before deploying).

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm test             # all tests, on a throwaway in-memory MongoDB
npm run build        # production build (output: standalone, for cPanel)
```

Pages to look at:
- `/` — normal links page
- `/?from=qr` — the version behind the QR code at the entrance (checks in a phone that has joined)
- `/?from=qr&demo=1` — same, with a sample "next match" scoreboard strip
- `/anything-else` — the 404 page ("Offside.")

## Stack
Next.js 14 (App Router, TypeScript), Tailwind CSS 3, fonts self-hosted through `next/font`. Hosting: cPanel Node.js app (`output: "standalone"`, `images.unoptimized`). Later phases add MongoDB Atlas, Resend and football-data.org.

## Environment
Copy `.env.example` to `.env.local` and fill in what the current phase needs. Joining needs `MONGODB_URI` (a MongoDB Atlas database used only by Crobar) with the teams seeded. `WIFI_NAME` and `WIFI_PASSWORD` are optional: without them, new members are told to ask the staff.

Email needs `RESEND_API_KEY`, `EMAIL_FROM` (an address on a domain verified in Resend), `EMAIL_REPLY_TO`, `APP_URL` and `UNSUBSCRIBE_SECRET` (a long random value; changing it breaks the links in emails already sent). `APP_URL` and `UNSUBSCRIBE_SECRET` are required in production. Without the Resend values, joining still works and the failure is recorded in the `emailsends` collection.

## Database
```bash
npm run seed:teams           # create all indexes, then add the launch teams (keeps admin edits)
npm run seed:teams -- --reset  # also restore team names and colours from lib/teams.seed.ts
npm run seed:admin           # first staff account, from ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD (-- --reset sets the password again)
npm run db:indexes           # create indexes only (run after adding an index; production has autoIndex off)
npm run db:check             # test the data layer on a throwaway in-memory MongoDB, no Atlas needed
```

## The /menu/ folder
The existing menu at `crobarlagos.com/menu/` is a static folder in `public_html`, served by Apache. The menu button links to `https://crobarlagos.com/menu` (`links.menu` in `lib/venue.config.ts`). This app must never define a `/menu` route. See brief §10 for the cutover steps.
