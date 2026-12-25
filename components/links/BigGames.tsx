import Link from "next/link";
import { MatchPoster } from "@/components/whats-on/MatchPoster";
import { linksColumn, textLink } from "@/lib/ui";
import { venueConfig } from "@/lib/venue.config";
import { loadBigMatches } from "@/lib/whatsOn";

/** The next big matches as posters, swiped sideways. Hidden when there are none. Render inside <Suspense>. */
export async function BigGames() {
  const data = await loadBigMatches();
  if (!data?.matches.length) return null;
  return (
    <section aria-labelledby="big-games" className={`${linksColumn} mt-12`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="big-games" className="font-display text-h2 font-extrabold text-cream">
          Big games coming up
        </h2>
        <Link href={venueConfig.links.whatsOn} className={`${textLink} shrink-0 py-3 text-small text-sage`}>
          All matches
        </Link>
      </div>
      <ul tabIndex={0} aria-labelledby="big-games" className="-mx-5 mt-2 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.matches.map((m) => (
          <li key={m.id} className="w-[300px] shrink-0 snap-start">
            <MatchPoster m={m} today={data.today} />
          </li>
        ))}
      </ul>
    </section>
  );
}
