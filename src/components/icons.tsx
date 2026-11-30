/**
 * Original marks for this product. Nothing here traces, recolours or
 * approximates another company's logo: the brand mark is a "V" chevron in a
 * squircle, and the shorts glyph is a stack of portrait cards rather than
 * the bolt shape the big site uses.
 */

export function ShortsIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      {/* A stack of portrait cards: short, vertical, one after another. */}
      <rect
        x="8.75"
        y="2.75"
        width="10.5"
        height="18.5"
        rx="3.25"
        fill="currentColor"
        opacity="0.28"
      />
      <rect
        x="4.75"
        y="5.75"
        width="11.5"
        height="12.5"
        rx="3.25"
        stroke="currentColor"
        strokeWidth="1.7"
      />
    </svg>
  );
}

export function SubscriptionsIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20 8H4V6h16v2zm-2-6H6v2h12V2zm4 10v8c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2v-8c0-1.1.9-2 2-2h16c1.1 0 2 .9 2 2zm-6 4l-6-3.27v6.53L16 16z" />
    </svg>
  );
}

/**
 * VidTube's mark: a downward chevron — the V — inside a soft squircle. It
 * points down, not right, specifically so it can never be mistaken for a
 * play triangle, and the palette is violet-to-cyan rather than red.
 */
export function LogoIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient
          id="vidtube-mark"
          x1="2"
          y1="2"
          x2="22"
          y2="22"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#22B8F5" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="2.5" width="21" height="19" rx="6.6" fill="url(#vidtube-mark)" />
      <path
        d="M7.9 8.7 12 15.5l4.1-6.8"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
