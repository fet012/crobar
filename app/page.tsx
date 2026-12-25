import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AnnouncementPopup } from "@/components/links/AnnouncementPopup";
import { BigGames } from "@/components/links/BigGames";
import { LinkRow } from "@/components/links/LinkRow";
import { PhotosButton } from "@/components/links/PhotosButton";
import { PitchMarkings } from "@/components/links/PitchMarkings";
import { ScoreboardStrip } from "@/components/links/ScoreboardStrip";
import { IconChat, IconMenu, IconScreen, IconStar } from "@/components/links/icons";
import { VenueCheckIn } from "@/components/links/VenueCheckIn";
import { WifiRow } from "@/components/links/WifiRow";
import { GALLERY } from "@/lib/gallery";
import { loadNextOnScreen } from "@/lib/fixtures/onScreen";
import { btnPrimary, linksColumn, textLink } from "@/lib/ui";
import { venueConfig } from "@/lib/venue.config";

type SearchParams = { from?: string };

/**
 * Links page. Two versions (brief §4.1 / §4.2):
 *  - `/?from=qr`  at the venue (QR at the entrance). Checks returning devices in (VenueCheckIn).
 *  - `/`          everywhere else. Never checks anyone in.
 * Above the headline: the next match staff have marked "On the big screen", if any.
 */
export default async function LinksPage({ searchParams }: { searchParams: SearchParams }) {
  const atVenue = searchParams.from === "qr";
  const nextFixture = await loadNextOnScreen();
  const { links } = venueConfig;
  const joinHref = atVenue ? `${links.join}?from=qr` : links.join;

  const mainBlock = (
    <>
      {nextFixture ? <ScoreboardStrip fixture={nextFixture} /> : null}
      <section aria-labelledby="hero-title" className={`${linksColumn} pt-10`}>
        <h1 id="hero-title" className="font-display text-hero font-black uppercase text-cream md:text-[70px]">
          {atVenue ? "Match day? You’re in the right place." : "Never miss your team at Crobar."}
        </h1>
        <p className="mt-5 text-body-l text-cream/90">
          {atVenue
            ? "Join the Crobar squad. Pick your team."
            : "Get an email on match days with the kick-off time in Lagos."}
        </p>
        {/* At the venue only, the button leads with the jersey prize (owner's decision, 25 Dec 2026).
            The draw itself still needs the LSLGA permit before it runs (brief §11). */}
        <Link href={joinHref} className={`${btnPrimary} mt-8`}>
          {atVenue ? "Win a free jersey" : "Get match-day alerts"}
        </Link>
        {atVenue ? (
          <p className="mt-3 text-small text-sage">Takes about a minute. Free Wi-Fi when you’re done.</p>
        ) : null}
      </section>
    </>
  );

  return (
    <main className="pb-12">
      {/* Hero: logo inside the centre circle, halfway line along the bottom. */}
      <header className="relative h-[240px] overflow-hidden">
        <PitchMarkings />
        <div className="relative flex h-full items-start justify-center pt-20">
          <Logo height={120} />
        </div>
        <div className="absolute right-4 top-4">
          <PhotosButton photos={GALLERY} />
        </div>
      </header>

      {atVenue ? <VenueCheckIn joinHref={joinHref}>{mainBlock}</VenueCheckIn> : mainBlock}
      {/* At the venue, VenueCheckIn shows it once the check-in is over. */}
      {atVenue ? null : <AnnouncementPopup />}

      <div className={linksColumn}>
        {/* Link rows: hairlines, no boxes */}
        <nav aria-label="Crobar links" className="mt-12">
          <ul className="divide-y divide-line border-y border-line">
            <li>
              {/* /menu/ is a static Apache folder: plain <a>, never a route. */}
              <LinkRow kind="static" href={links.menu} icon={<IconMenu />} label="See the menu" />
            </li>
            <li>
              {/* Members get a sheet with the details. Everyone else is sent to join. */}
              <WifiRow joinHref={joinHref} />
            </li>
            <li>
              <LinkRow href={links.whatsOn} icon={<IconScreen />} label="What’s on this week" />
            </li>
            <li>
              <LinkRow href={links.review} icon={<IconStar />} label="Tell us how we did" />
            </li>
            {links.whatsapp ? (
              <li>
                <LinkRow kind="external" href={links.whatsapp} icon={<IconChat />} label="Bringing a group? Message us" />
              </li>
            ) : null}
          </ul>
        </nav>
      </div>

      {/* Below the links and streamed in, so a slow database never delays or moves a button. */}
      <Suspense fallback={null}>
        <BigGames />
      </Suspense>

      <div className={linksColumn}>

        {/* Social icons render here once handles are set in venue.config.ts (all Unconfirmed). */}

        <footer className="mt-8 space-y-4 text-small text-sage">
          {!atVenue ? <p>At Crobar? Scan the QR code at the entrance to check in.</p> : null}
          <p>
            <Link href={links.privacy} className={textLink}>
              Privacy
            </Link>
          </p>
        </footer>
      </div>
    </main>
  );
}
