# Crobar

The mobile web app for Crobar, the 12–12 Sports Bar in Lagos: links page, match-day sign-up with a live jersey, returning-guest check-in, match-day emails and a staff dashboard. Full scope and design: [CROBAR-BRIEF.md](CROBAR-BRIEF.md).

**Current state: step 9.** The links page, the join form with the live jersey, automatic check-in for returning phones at the venue, Wi-Fi details for members, the welcome email, the email preferences page and the staff dashboard (`/admin`: members, visits, matches, events, staff, downloads). `/whats-on` shows two weeks of matches and quiet-day events. Fixtures come from football-data.org. Match-day emails and the Monday events email are built, but stay off until the business name and address are in `lib/venue.config.ts` and Resend is set up.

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
- `/whats-on` — matches and events for the next two weeks
- `/anything-else` — the 404 page ("Offside.")

## Stack
Next.js 14 (App Router, TypeScript), Tailwind CSS 3, fonts self-hosted through `next/font`. Hosting: cPanel Node.js app (`output: "standalone"`, `images.unoptimized`). Later phases add MongoDB Atlas, Resend and football-data.org.

## Environment
Copy `.env.example` to `.env.local` and fill in what the current phase needs. Joining needs `MONGODB_URI` (a MongoDB Atlas database used only by Crobar) with the teams seeded. `WIFI_NAME` and `WIFI_PASSWORD` are optional: without them, new members are told to ask the staff.

Email needs `RESEND_API_KEY`, `EMAIL_FROM` (an address on a domain verified in Resend), `EMAIL_REPLY_TO`, `APP_URL` and `UNSUBSCRIBE_SECRET` (a long random value; changing it breaks the links in emails already sent). `UNSUBSCRIBE_SECRET` is required in production; without `APP_URL` the live address is used. Every email sent or failed is written to `email.log`, next to `server.js`, with the reason and a masked address. Without the Resend values, joining still works and the failure is recorded in the `emailsends` collection.

## Database
```bash
npm run seed:teams           # create all indexes, then add the launch teams (keeps admin edits)
npm run seed:teams -- --reset  # also restore team names and colours from lib/teams.seed.ts
npm run seed:admin           # first staff account, from ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD (-- --reset sets the password again)
npm run db:indexes           # create indexes only (run after adding an index; production has autoIndex off)
npm run db:check             # test the data layer on a throwaway in-memory MongoDB, no Atlas needed
```

## Fixtures and scheduled jobs
Fixtures need `FOOTBALL_DATA_TOKEN`. Staff can press "Update now" in `/admin` → Matches at any time. On the live site, cPanel runs four jobs (Cron Jobs), with the real value of `CRON_SECRET` typed into each command:

```
0 */3 * * *  curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://crobarlagos.com/api/cron/fixtures >> $HOME/logs/crobar-cron.log 2>&1
*/15 * * * * curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://crobarlagos.com/api/cron/matchday >> $HOME/logs/crobar-cron.log 2>&1
*/15 * * * 1 curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://crobarlagos.com/api/cron/nights   >> $HOME/logs/crobar-cron.log 2>&1
*/2 * * * *  curl -fsS -m 30 https://crobarlagos.com/api/health > /dev/null 2>&1
```

The last one needs no secret. It keeps the host from putting the app to sleep, and answers 503 if the database can't be reached.

The second one sends the match-day emails: 9am Lagos time on the day (6pm the evening before for morning kick-offs), only for matches ticked "On the big screen", and never more than one email a day to the same fan. It also retries welcome emails that failed in the last day. Resend's free plan stops at 100 emails a day.

The third one sends "This week at Crobar" to members who turned on "Events and offers". It runs all Monday but only sends between 10am and 8pm Lagos time, so the server's time zone doesn't matter, and each run carries on where the last one stopped. Nobody gets it twice in a week, and nothing goes out in a week without events.

Run `npm run db:indexes` before switching emails on: the one-a-day rule relies on an index.

Create the `logs` folder in the cPanel home folder first. The competitions followed are in `lib/venue.config.ts`: check them each August, when clubs go up and down.

## The /menu/ folder
The existing menu at `crobarlagos.com/menu/` is a static folder in `public_html`, served by Apache. The menu button links to `https://crobarlagos.com/menu` (`links.menu` in `lib/venue.config.ts`). This app must never define a `/menu` route. See brief §10 for the cutover steps.
