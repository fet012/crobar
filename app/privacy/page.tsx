import type { Metadata } from "next";
import Link from "next/link";
import { linksColumn, textLink } from "@/lib/ui";

// PLACEHOLDER. Real, reviewed text is phase 12 (brief §4.9, §11). Do not launch with this page.
export const metadata: Metadata = { title: "Privacy Policy", robots: { index: false } };

export default function PrivacyPage() {
  return (
    <main className={`${linksColumn} max-w-form py-12`}>
      <p>
        <Link href="/" className={`${textLink} text-small text-sage`}>
          Back
        </Link>
      </p>
      <h1 className="mt-6 font-display text-h1 font-extrabold text-cream">Privacy Policy</h1>
      <div className="mt-6 border-l-4 border-flag bg-turf px-4 py-3 text-body text-cream">
        This page is a placeholder. Crobar’s privacy policy will be published here after review.
      </div>
    </main>
  );
}
