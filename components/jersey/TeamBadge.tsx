import type { PickerTeam } from "./types";

/**
 * Colour badge in front of a team's name: a disc in the club's primary colour, ringed in the
 * secondary, with the 3-letter code. Stands in for crests (trademark risk).
 */
export function TeamBadge({ team, size = 32 }: { team: Pick<PickerTeam, "code" | "colors">; size?: number }) {
  const { primary, secondary, text, pattern } = team.colors;
  const striped = pattern === "stripes";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <defs>
        <clipPath id={`b-${team.code}`}>
          <circle cx="16" cy="16" r="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#b-${team.code})`}>
        <rect width="32" height="32" fill={primary} />
        {striped && [8, 18].map((x) => <rect key={x} x={x} width="5" height="32" fill={secondary} opacity=".55" />)}
      </g>
      <circle cx="16" cy="16" r="14.5" fill="none" stroke={secondary} strokeWidth="2" />
      <text
        x="16"
        y="16.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-shoulders), Impact, sans-serif"
        fontWeight="800"
        fontSize="10.5"
        fill={text}
        stroke={striped ? primary : "none"}
        strokeWidth={striped ? 2 : 0}
        paintOrder="stroke"
      >
        {team.code}
      </text>
    </svg>
  );
}
