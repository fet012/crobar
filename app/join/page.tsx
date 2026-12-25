import type { Metadata } from "next";
import Link from "next/link";
import { JoinForm } from "@/components/join/JoinForm";
import { loadJoinPage } from "@/lib/joinPage";
import { phoneCountries } from "@/lib/phone";

export const metadata: Metadata = {
  title: "Join the squad",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

// Built once on the server: sorting by country name differs between Node and browsers,
// so building it in the client caused a hydration mismatch.
const COUNTRIES = phoneCountries();

export default async function JoinPage({ searchParams }: { searchParams: { from?: string } }) {
  const from = searchParams.from === "qr" ? "qr" : "home";
  const { teams, drawOpen } = await loadJoinPage();
  return (
    <main>
      <nav className="absolute left-0 top-0 z-30 p-3">
        <Link
          href={from === "qr" ? "/?from=qr" : "/"}
          className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-small font-medium text-sage hover:text-cream"
        >
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12.5 4.5 7 10l5.5 5.5" />
          </svg>
          Back
        </Link>
      </nav>
      <JoinForm teams={teams} drawOpen={drawOpen} from={from} countries={COUNTRIES} />
    </main>
  );
}
