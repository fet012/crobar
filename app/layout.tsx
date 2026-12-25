import type { Metadata, Viewport } from "next";
import { graduate, jost, shoulders } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Crobar · The 12–12 Sports Bar", template: "%s · Crobar" },
  description: "Crobar, the 12–12 sports bar in Lagos. Match-day alerts, what's on, the menu and free Wi-Fi.",
  applicationName: "Crobar",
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
