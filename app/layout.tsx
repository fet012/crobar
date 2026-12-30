import type { Metadata, Viewport } from "next";
import { GALLERY } from "@/lib/gallery";
import { venueConfig } from "@/lib/venue.config";
import { graduate, jost, shoulders } from "./fonts";
import "./globals.css";

/** The photo shown when a link is shared: the bar with the Crobar sign. */
const { src, alt, width, height } = GALLERY[0];

export const metadata: Metadata = {
  metadataBase: new URL(venueConfig.url),
  title: { default: "Crobar · The 12–12 Sports Bar in Lagos", template: "%s · Crobar" },
  description: "Crobar is the 12–12 sports bar in Lagos. See this matchweek’s big football matches, what’s on and the menu, and get an email when your team plays.",
  applicationName: "Crobar",
  // Next fills in each page's own title and description.
  openGraph: { type: "website", siteName: "Crobar", locale: "en_NG", url: "./", images: [{ url: venueConfig.url + src, alt, width, height }] },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0B2A1E",
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jost.variable} ${shoulders.variable} ${graduate.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
