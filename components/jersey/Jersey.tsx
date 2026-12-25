import { useId } from "react";
import type { JerseyColors } from "./types";

// The back of a football shirt (brief §3.3). viewBox 320 × 360.
// Name along an arc above the number, both in Graduate. Colours only: no crests, no kit-maker marks.

const SHIRT =
  "M118 24 C130 36 190 36 202 24 L258 40 Q284 50 296 72 L316 128 L270 146 L250 118 L254 336 Q160 348 66 336 L70 118 L50 146 L4 128 L24 72 Q36 50 62 40 Z";
const COLLAR = "M116 23 C128 39 192 39 204 23";
// Arc for the name: circle centre (160, 400), r 260 → top of the arc at y = 140.
const NAME_ARC = "M -80 300 A 260 260 0 0 1 400 300";
const NAME_ARC_USABLE = 176; // px of arc that fits across the shoulders

function nameSize(len: number) {
  if (len <= 6) return 30;
  if (len <= 9) return 26;
  if (len <= 12) return 22;
  return Math.max(4, 264 / len); // longer nicknames print smaller, so they still fit
}

export function Jersey({
  colors,
  name,
  number,
  label,
  blank = false,
  className = "",
}: {
  colors: JerseyColors;
  /** Already uppercased. Empty → "YOUR NAME" placeholder at 40% opacity. */
  name?: string;
  /** Empty → "12" placeholder (a nod to the 12–12). */
  number?: string;
  /** Accessible description, updated by the parent on blur (not on every keystroke). */
  label?: string;
  /** Just the shirt, no lettering, hidden from screen readers (match posters). */
  blank?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const { primary, secondary, text, pattern, numberPanel } = colors;
  const shownName = name || "YOUR NAME";
  const shownNumber = number || "12";
  const isPlaceholderName = !name;
  const isPlaceholderNumber = !number;
  const fontSize = nameSize(shownName.length);
  const fit = shownName.length > 9;

  const fill = { transition: "fill 240ms cubic-bezier(0.2, 0.8, 0.2, 1)" } as const;

  return (
    <svg viewBox="0 0 320 360" {...(blank ? { "aria-hidden": true } : { role: "img", "aria-label": label })} className={className}>
      <defs>
        <clipPath id={`shirt-${id}`}>
          <path d={SHIRT} />
        </clipPath>
        <path id={`arc-${id}`} d={NAME_ARC} />
      </defs>

      <g clipPath={`url(#shirt-${id})`}>
        <rect x="0" y="0" width="320" height="360" fill={primary} style={fill} />
        {pattern === "stripes" &&
          // 7 vertical bands, alternate ones in the secondary colour
          [1, 3, 5].map((i) => (
            <rect key={i} x={(320 / 7) * i} y="0" width={320 / 7} height="360" fill={secondary} style={fill} />
          ))}
        {pattern === "hoops" &&
          [1, 3, 5].map((i) => <rect key={i} x="0" y={(360 / 6) * i} width="320" height={360 / 6} fill={secondary} style={fill} />)}
        {pattern === "halves" && <rect x="160" y="0" width="160" height="360" fill={secondary} style={fill} />}
        {pattern === "sash" && <path d="M-20 40 L40 0 L340 320 L280 360 Z" fill={secondary} style={fill} />}
        {pattern === "sleeves" && (
          <>
            <rect x="0" y="0" width="68" height="360" fill={secondary} style={fill} />
            <rect x="252" y="0" width="68" height="360" fill={secondary} style={fill} />
          </>
        )}
        {numberPanel && !blank && <rect x="82" y="96" width="156" height="200" rx="12" fill={primary} style={fill} />}
      </g>

      {/* outline and collar */}
      <path d={SHIRT} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={COLLAR} fill="none" stroke={secondary} strokeWidth="7" strokeLinecap="round" style={{ transition: "stroke 240ms" }} />

      {blank ? null : (
        <>
          {/* name on the arc */}
          <text
            fontFamily="var(--font-graduate), Rockwell, serif"
            fontSize={fontSize}
            letterSpacing="0.06em"
            fill={text}
            stroke={secondary}
            strokeWidth="1.5"
            paintOrder="stroke"
            opacity={isPlaceholderName ? 0.4 : 1}
            style={fill}
          >
            <textPath
              href={`#arc-${id}`}
              startOffset="50%"
              textAnchor="middle"
              {...(fit ? { textLength: NAME_ARC_USABLE, lengthAdjust: "spacingAndGlyphs" } : {})}
            >
              {shownName}
            </textPath>
          </text>

          {/* number */}
          <text
            x="160"
            y="232"
            textAnchor="middle"
            dominantBaseline="central"
            fontFamily="var(--font-graduate), Rockwell, serif"
            fontSize="120"
            fill={text}
            stroke={secondary}
            strokeWidth="1.5"
            paintOrder="stroke"
            opacity={isPlaceholderNumber ? 0.4 : 1}
            style={fill}
          >
            {shownNumber}
          </text>
        </>
      )}
    </svg>
  );
}
