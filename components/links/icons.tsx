// 24 px line icons, drawn for Crobar. Stroke uses currentColor (gold in link rows).
type P = { className?: string };
const base = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

/** Menu: a plate with knife and fork. */
export const IconMenu = ({ className }: P) => (
  <svg {...base} className={className}>
    <circle cx="12" cy="12" r="5.5" />
    <path d="M3 4v5a1.5 1.5 0 0 0 3 0V4M4.5 9.5V20M20.5 4c-1.6 0-2.5 2-2.5 5s.9 4 2.5 4V20" />
  </svg>
);

export const IconWifi = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.5a5 5 0 0 1 6.8 0" />
    <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
  </svg>
);

/** What's on: a screen with a pitch on it. */
export const IconScreen = ({ className }: P) => (
  <svg {...base} className={className}>
    <rect x="2.5" y="4" width="19" height="13" rx="1" />
    <path d="M12 4v13M8 21h8" />
    <circle cx="12" cy="10.5" r="2.5" />
  </svg>
);

export const IconStar = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
  </svg>
);

/** Group / WhatsApp: a speech bubble. */
export const IconChat = ({ className }: P) => (
  <svg {...base} className={className}>
    <path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3.5 20.5l1.4-4.4A8.5 8.5 0 1 1 20.5 11.5z" />
  </svg>
);

export const IconChevron = ({ className }: P) => (
  <svg {...base} width={20} height={20} viewBox="0 0 20 20" className={className}>
    <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
  </svg>
);
