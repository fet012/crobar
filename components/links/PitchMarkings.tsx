/**
 * Motif 1 (brief §3.2): one static drawing of the halfway line and centre circle, in `line`, 1.5 px.
 * The halfway line runs along the bottom of the hero, the circle sits on it and is cropped by the
 * screen edges, so the logo sits inside the top half of the centre circle. Drawn, never a gradient.
 */
export function PitchMarkings() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-full w-full"
      preserveAspectRatio="xMidYMax slice"
      viewBox="0 0 480 280"
    >
      <g fill="none" stroke="#2D5641" strokeWidth="1.5" vectorEffect="non-scaling-stroke">
        <line x1="-200" y1="279.25" x2="680" y2="279.25" vectorEffect="non-scaling-stroke" />
        <circle cx="240" cy="279.25" r="232" vectorEffect="non-scaling-stroke" />
      </g>
      <circle cx="240" cy="279.25" r="3.5" fill="#2D5641" />
    </svg>
  );
}
