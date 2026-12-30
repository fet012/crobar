import Link from "next/link";
import { MatchPoster } from "@/components/whats-on/MatchPoster";
import { leadersFirst } from "@/lib/mainMatches";
import { linksColumn } from "@/lib/ui";
import { venueConfig } from "@/lib/venue.config";
import { loadMainMatches } from "@/lib/whatsOn";

/** The current matchweeks' big matches as posters, swiped sideways. Hidden when there are none. Render inside <Suspense>. */
export async function BigGames() {
  const data = await loadMainMatches();
  const matches = (data?.rounds ?? []).flatMap((r) => r.matches).sort(leadersFirst);
  if (!data || !matches.length) return null;
  return (
    <section aria-labelledby="big-games" className={`${linksColumn} mt-14`}>
      <h2 id="big-games" className="font-display text-h1 font-extrabold text-cream [text-wrap:balance]">
        Watch it at Crobar
      </h2>
      <p className="mt-2 text-body-l text-cream/90">Big games are better with a crowd.</p>
      <ul tabIndex={0} aria-labelledby="big-games" className="-mx-5 mt-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {matches.map((m) => (
          <li key={m.id} className="w-[300px] shrink-0 snap-start">
            <MatchPoster m={m} today={data.today} />
          </li>
        ))}
      </ul>
      <Link
        href={venueConfig.links.whatsOn}
        className="press mt-4 inline-flex h-12 w-full items-center justify-center rounded-full border border-cream/40 bg-pitch px-6 text-body font-medium text-cream hover:border-gold"
      >
        See more matches
      </Link>
    </section>
  );
}
