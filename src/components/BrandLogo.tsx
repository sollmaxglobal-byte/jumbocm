import { Link } from "@tanstack/react-router";
import { GlovexMark } from "@/components/brand/GlovexMark";

type BrandLogoProps = {
  className?: string;
  /** `lockup` = sigil + wordmark, `mark` = sigil only. */
  variant?: "lockup" | "mark";
  /** Drop the teal tile and draw the glyph in `currentColor` (for dark/coloured surfaces). */
  flat?: boolean;
  /** Wrap the lockup in a link to the sign-in page. */
  link?: boolean;
};

/**
 * Glovex Express brand lockup: the interlocking-chevron sigil beside a two-line
 * wordmark. The mark carries the identity; the wordmark never stands alone as the logo.
 */
export function BrandLogo({
  className = "",
  variant = "lockup",
  flat = false,
  link = false,
}: BrandLogoProps) {
  const logo = (
    <span className={`brand-lockup ${className}`} role="img" aria-label="Glovex Express">
      <GlovexMark className="brand-lockup-mark" badge={!flat} />
      {variant === "lockup" && (
        <span className="brand-wordmark">
          <span className="brand-wordmark-name">Glovex</span>
          <span className="brand-wordmark-sub">Express</span>
        </span>
      )}
    </span>
  );

  return link ? <Link to="/login">{logo}</Link> : logo;
}
