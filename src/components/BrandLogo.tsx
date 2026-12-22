import { Link } from "@tanstack/react-router";

/**
 * Brand lockup: a gold emblem with a rising-trend glyph plus the wordmark.
 * Drawn inline so it stays crisp at any size and costs no extra request.
 */
export function BrandLogo({ className = "", link = false }: { className?: string; link?: boolean }) {
  const logo = (
    <span className={`brand-logo ${className}`} role="img" aria-label="JumboCM Invest">
      <svg className="brand-logo-mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="jumbo-mark-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f7e4b8" />
            <stop offset="46%" stopColor="#dcae5f" />
            <stop offset="100%" stopColor="#b2822f" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11.5" fill="url(#jumbo-mark-gold)" />
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="10.5"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="0.9"
        />
        <path
          d="M10.5 27.6 17.6 20.5 22.4 25.3 29.4 14.4"
          fill="none"
          stroke="#10201d"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.6 13.6h6.2v6.2"
          fill="none"
          stroke="#10201d"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="brand-logo-wordmark">
        JumboCM <strong>Invest</strong>
      </span>
    </span>
  );

  return link ? <Link to="/login">{logo}</Link> : logo;
}
