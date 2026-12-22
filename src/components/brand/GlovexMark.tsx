import { useId } from "react";

/**
 * The Glovex Express sigil: two interlocking chevrons crossing into an "X" with a
 * diamond at the core — protection (the glove) meeting velocity (the express).
 * Drawn inline so it stays crisp at any size and costs no extra request.
 *
 * `badge` renders the full emblem (teal tile + bronze glyph) used on light surfaces.
 * Without it the glyph is drawn in `currentColor`, for coloured or dark surfaces.
 */
export function GlovexMark({
  className = "",
  badge = true,
  label,
}: {
  className?: string;
  badge?: boolean;
  label?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const badgeId = `gxBadge${uid}`;
  const bronzeId = `gxBronze${uid}`;
  const maskId = `gxCut${uid}`;

  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={badgeId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c5f67" />
          <stop offset="55%" stopColor="#12424a" />
          <stop offset="100%" stopColor="#08262c" />
        </linearGradient>
        <linearGradient id={bronzeId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f8e6bd" />
          <stop offset="42%" stopColor="#dcae5f" />
          <stop offset="100%" stopColor="#a97c2a" />
        </linearGradient>
        <mask id={maskId}>
          <rect width="48" height="48" fill="#000" />
          <path
            d="M13 10 L30 24 L13 38"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinejoin="miter"
          />
          <path
            d="M35 10 L18 24 L35 38"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinejoin="miter"
          />
          <path d="M24 19.4 L28.6 24 L24 28.6 L19.4 24 Z" fill="#000" />
        </mask>
      </defs>

      {badge && (
        <>
          <rect width="48" height="48" rx="13" fill={`url(#${badgeId})`} />
          <rect
            x="0.8"
            y="0.8"
            width="46.4"
            height="46.4"
            rx="12.4"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.16"
            strokeWidth="1.6"
          />
        </>
      )}

      <rect
        width="48"
        height="48"
        rx={badge ? 13 : 0}
        fill={badge ? `url(#${bronzeId})` : "currentColor"}
        mask={`url(#${maskId})`}
      />

      {badge && <path d="M24 19.2 L28.8 24 L24 28.8 L19.2 24 Z" fill="#fdf3dd" />}
    </svg>
  );
}
