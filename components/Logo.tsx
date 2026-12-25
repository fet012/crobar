import { venueConfig } from "@/lib/venue.config";

/**
 * The Crobar logo exactly as supplied: never recolour, stretch, outline or shadow it.
 * Only on pitch or pitch-deep. Minimum 96 px tall so the tagline stays legible (brief §3.2).
 */
export function Logo({ height = 120, className = "" }: { height?: number; className?: string }) {
  const h = Math.max(96, height);
  const w = Math.round((h * venueConfig.logo.width) / venueConfig.logo.height);
  return (
    // Plain <img>: images are unoptimized on cPanel anyway, and this keeps the PNG untouched.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={venueConfig.logo.src}
      width={w}
      height={h}
      alt="Crobar, the 12–12 sports bar"
      className={className}
      decoding="async"
      fetchPriority="high"
    />
  );
}
