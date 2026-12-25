import type { Metadata } from "next";
import { PreferencesForm } from "@/components/preferences/PreferencesForm";
import { dbConnect } from "@/lib/db";
import { loadJoinPage } from "@/lib/joinPage";
import { loadPreferences } from "@/lib/preferences";
import { linksColumn } from "@/lib/ui";
import { venueConfig } from "@/lib/venue.config";

export const metadata: Metadata = {
  title: "Your Crobar emails",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // the address of this page is a personal link
};
export const dynamic = "force-dynamic";

/** Email preferences. Opening the page changes nothing; only its buttons do. */
export default async function PreferencesPage({ searchParams }: { searchParams: { t?: string | string[] } }) {
  const t = typeof searchParams.t === "string" ? searchParams.t : "";
  if (t) await dbConnect();
  const prefs = t ? await loadPreferences(t) : null;
  const { contactEmail } = venueConfig;

  return (
    <main className={`${linksColumn} max-w-form pb-16 pt-12`}>
      <h1 className="font-display text-h1 font-extrabold text-cream md:text-[50px]">Your Crobar emails</h1>
      {prefs ? (
        <PreferencesForm token={t} initial={prefs} teams={(await loadJoinPage()).teams} />
      ) : (
        <p className="mt-5 text-body-l text-cream/90">
          This link doesn’t work any more.{" "}
          {contactEmail ? `Email us at ${contactEmail} and we’ll sort it out.` : "Talk to any of our staff and we’ll sort it out."}
        </p>
      )}
    </main>
  );
}
