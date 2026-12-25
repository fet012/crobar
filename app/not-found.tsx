import Link from "next/link";
import { btnPrimary, linksColumn } from "@/lib/ui";

export default function NotFound() {
  return (
    <main className={`${linksColumn} flex min-h-dvh flex-col justify-center py-16`}>
      <h1 className="font-display text-hero font-black uppercase text-cream">Offside.</h1>
      <p className="mt-4 text-body-l text-sage">That page doesn’t exist.</p>
      <Link href="/" className={`${btnPrimary} mt-8`}>
        Back to Crobar
      </Link>
    </main>
  );
}
