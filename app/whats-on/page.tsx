import type { Metadata } from "next";
import Link from "next/link";
import { MatchList } from "@/components/whats-on/MatchList";
import { NightList, RackDivider } from "@/components/whats-on/NightList";
import { mainMatches } from "@/lib/mainMatches";
import { linksColumn, textLink } from "@/lib/ui";
import { loadWhatsOn } from "@/lib/whatsOn";

export const metadata: Metadata = {
  title: { absolute: "What’s on: football and events at Crobar, Lagos" },
  description: "This matchweek’s football at Crobar, the 12–12 sports bar in Lagos: the big matches with their kick-off times, plus upcoming events.",
  alternates: { canonical: "/whats-on" },
};
export const dynamic = "force-dynamic";

/** Matches and quiet-day Nights for the next 14 days (brief §4.5). */
export default async function WhatsOnPage() {
  const data = await loadWhatsOn();
  return (
    <main className={`${linksColumn} pb-16 pt-6`}>
      <Link href="/" className={`${textLink} inline-flex min-h-12 items-center text-small text-sage`}>
        Back
      </Link>
      <h1 className="mt-4 font-display text-h1 font-extrabold text-cream md:text-[50px]">What’s on at Crobar</h1>
      {!data ? (
        <p className="mt-6 border-l-4 border-flag bg-turf px-4 py-3 text-body text-cream">We couldn’t load the fixtures. Pull down to refresh.</p>
      ) : (
        <>
          {data.matches.length ? (
            <MatchList matches={data.matches} main={mainMatches(data.matches, data.today)} />
          ) : (
            <p className="mt-6 text-body-l text-sage">No big games on the calendar this week. The snooker table’s free, though.</p>
          )}
          <RackDivider />
          <section aria-labelledby="nights-title">
            <h2 id="nights-title" className="font-display text-h1 font-extrabold text-cream">
              Events at Crobar
            </h2>
            {data.nights.length ? <NightList nights={data.nights} today={data.today} /> : <p className="mt-4 text-body-l text-sage">Nothing special on yet. Check back soon.</p>}
          </section>
        </>
      )}
    </main>
  );
}
