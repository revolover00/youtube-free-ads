/**
 * The interface icon set, drawn in the reference's visual language.
 *
 * Why this file exists: the app was drawing every glyph with lucide-react,
 * which renders `fill="none" stroke="currentColor" stroke-width="2"` with
 * round caps and round joins. That is a soft, thick, rounded drawing style.
 * The reference draws crisp geometry roughly 1.5px thick with mitred
 * corners, and fills solid for selected and pressed states. Side by side
 * that difference reads instantly even when every box and gap is correct,
 * which is why the layout could measure right and still look like an
 * imitation.
 *
 * Every path here is written for this project. Nothing was copied from the
 * reference -- its assets are off-limits under the brief and the site is
 * unreachable from this sandbox anyway -- these are ordinary interface
 * glyphs constructed on a 24x24 grid to the same weight and corner
 * treatment.
 *
 * Two drawing modes:
 *   `solid`   -- filled geometry (selected guide rows, a pressed thumb).
 *   outline   -- 1.5px strokes, `miter` joins, `butt` caps, no rounding.
 */
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & {
  className?: string;
  /** Draw the filled variant, used for selected and pressed states. */
  solid?: boolean;
};

const BASE = {
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  focusable: "false",
} as const;

/** Outline geometry: thin, sharp-cornered, unrounded. */
function Stroke({ className = "h-6 w-6", children, ...rest }: IconProps) {
  return (
    <svg
      {...BASE}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="butt"
      strokeLinejoin="miter"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Filled geometry. */
function Fill({ className = "h-6 w-6", children, ...rest }: IconProps) {
  return (
    <svg {...BASE} className={className} fill="currentColor" {...rest}>
      {children}
    </svg>
  );
}

/* ---------------------------------------------------------------- guide */

export function HomeIcon({ solid, ...p }: IconProps) {
  return solid ? (
    <Fill {...p}>
      <path d="M12 3.2 3 10.4V21h6.2v-6.4h5.6V21H21V10.4L12 3.2Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <path d="M12 3.95 3.75 10.55V20.25h5v-6.3h6.5v6.3h5V10.55L12 3.95Z" />
    </Stroke>
  );
}

export function ShortsGlyph({ solid, ...p }: IconProps) {
  // The short-form marker: an upright rounded frame carrying a play wedge.
  // Two corrections from magnified sightings -- it was a thin pill first
  // (far too narrow), then still narrow at 11 wide. The frame reads right
  // at 13 wide by 19 tall on the 24 grid, and the wedge has to be large
  // enough to stay legible at the 24px the guide actually renders it.
  return solid ? (
    <Fill {...p}>
      <rect x="5.5" y="2.5" width="13" height="19" rx="6.5" />
      <path d="M10.1 7.7v8.6L16.8 12l-6.7-4.3Z" fill="var(--color-yt-bg, #0f0f0f)" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <rect x="6.15" y="3.15" width="11.7" height="17.7" rx="5.85" />
      <path d="M10.4 8.3v7.4L16.2 12l-5.8-3.7Z" fill="currentColor" stroke="none" />
    </Stroke>
  );
}

export function SubscriptionsGlyph({ solid, ...p }: IconProps) {
  return solid ? (
    <Fill {...p}>
      <path d="M4 8h16v12H4V8Zm6 2.8v6.4L15.2 14 10 10.8Z" />
      <path d="M6 5.5h12V7H6V5.5ZM8 3h8v1.5H8V3Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <rect x="3.75" y="8.25" width="16.5" height="11.5" />
      <path d="M6 5.75h12M8 3.25h8" />
      <path d="M10.5 11.2v5.6L15.2 14l-4.7-2.8Z" fill="currentColor" stroke="none" />
    </Stroke>
  );
}

export function YouAvatarIcon({ solid, ...p }: IconProps) {
  return solid ? (
    <Fill {...p}>
      <path d="M12 12a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM12 13.6c-4 0-7.2 2.2-7.2 5V21h14.4v-2.4c0-2.8-3.2-5-7.2-5Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <circle cx="12" cy="7.9" r="3.9" />
      <path d="M4.9 20.25v-1.6c0-2.6 3.2-4.7 7.1-4.7s7.1 2.1 7.1 4.7v1.6" />
    </Stroke>
  );
}

export function HistoryIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.9 12a8.1 8.1 0 1 0 2.5-5.85" />
      <path d="M3.3 3.9v4.2h4.2" />
      <path d="M12 7.3V12l3.6 2.1" />
    </Stroke>
  );
}

export function PlaylistIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.5 6.25h12M3.5 11.25h12M3.5 16.25h7" />
      <path d="M15.5 12.4v7.2l6-3.6-6-3.6Z" fill="currentColor" stroke="none" />
    </Stroke>
  );
}

export function YourVideosIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="2.75" y="4.75" width="18.5" height="14.5" />
      <path d="M10 8.9v6.2L15.4 12 10 8.9Z" fill="currentColor" stroke="none" />
    </Stroke>
  );
}

export function WatchLaterIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 6.75V12l3.9 2.3" />
    </Stroke>
  );
}

export function ThumbUpIcon({ solid, ...p }: IconProps) {
  const hand =
    "M7.4 20.25h8.9c1.1 0 2-.7 2.3-1.7l2-6.3c.3-1.1-.5-2.2-1.7-2.2h-5.2l.8-3.9c.2-1-.4-2-1.4-2.2-.7-.2-1.4.1-1.8.8L7.4 10.2v10.05Z";
  return solid ? (
    <Fill {...p}>
      <path d={hand} />
      <path d="M2.75 10.2h3.4v10.05h-3.4V10.2Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <path d={hand} />
      <rect x="2.75" y="10.2" width="3.4" height="10.05" />
    </Stroke>
  );
}

export function ThumbDownIcon({ solid, ...p }: IconProps) {
  const hand =
    "M16.6 3.75H7.7c-1.1 0-2 .7-2.3 1.7l-2 6.3c-.3 1.1.5 2.2 1.7 2.2h5.2l-.8 3.9c-.2 1 .4 2 1.4 2.2.7.2 1.4-.1 1.8-.8l3.9-5.45V3.75Z";
  return solid ? (
    <Fill {...p}>
      <path d={hand} />
      <path d="M17.85 3.75h3.4V13.8h-3.4V3.75Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <path d={hand} />
      <rect x="17.85" y="3.75" width="3.4" height="10.05" />
    </Stroke>
  );
}

/* ------------------------------------------------------------ explore */

export function TrendingIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12.6 2.2C13.1 5.4 15 7 16.6 8.9c1.4 1.7 2 3.4 2 5.5a6.6 6.6 0 0 1-13.2 0c0-2.5 1.2-4.1 2.6-5.5.2 1.2.7 2 1.5 2.5 1-2.8 2.3-5.8 3.1-9.2Z" />
      <path d="M12.1 12.4c1.3 1.1 2.1 2.2 2.1 3.5a2.3 2.3 0 0 1-4.6 0c0-1.3 1-2.3 2.5-3.5Z" />
    </Stroke>
  );
}

export function MusicIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M9.25 17.5V4.6l10-2.1v12.4" />
      <circle cx="6.5" cy="17.9" r="2.75" />
      <circle cx="16.5" cy="15.4" r="2.75" />
    </Stroke>
  );
}

export function GamingIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M7.25 7.25h9.5a4.75 4.75 0 0 1 4.6 5.95l-.9 3.5a2.6 2.6 0 0 1-4.5.95L14.2 15.5H9.8l-1.75 2.15a2.6 2.6 0 0 1-4.5-.95l-.9-3.5a4.75 4.75 0 0 1 4.6-5.95Z" />
      <path d="M6.6 10.6v2.8M5.2 12h2.8" />
      <path d="M15.9 11.1h.01M18 13.2h.01" strokeWidth={2.1} strokeLinecap="round" />
    </Stroke>
  );
}

export function NewsIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.75 5.75h12.5v13.5a1.5 1.5 0 0 0 1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5V5.75Z" />
      <path d="M16.25 9.25h4v10a1.5 1.5 0 0 1-1.5 1.5" />
      <path d="M6.5 8.75h7M6.5 12h7M6.5 15.25h4" />
    </Stroke>
  );
}

export function SportsIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M7.25 3.75h9.5v6a4.75 4.75 0 0 1-9.5 0v-6Z" />
      <path d="M7.25 5.75H4.5v1.5a3.5 3.5 0 0 0 3 3.45M16.75 5.75h2.75v1.5a3.5 3.5 0 0 1-3 3.45" />
      <path d="M12 14.5v3.75M8.25 20.25h7.5" />
    </Stroke>
  );
}

/* ------------------------------------------------------------ masthead */

export function MenuIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <path d="M3 6h18v1.6H3V6Zm0 5.2h18v1.6H3v-1.6ZM3 16.4h18V18H3v-1.6Z" />
    </Fill>
  );
}

export function SearchIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="10.4" cy="10.4" r="6.65" />
      <path d="M15.3 15.3 20.6 20.6" />
    </Stroke>
  );
}

export function MicIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path
        d="M12 14.4a3.4 3.4 0 0 0 3.4-3.4V6.2a3.4 3.4 0 1 0-6.8 0V11a3.4 3.4 0 0 0 3.4 3.4Z"
        fill="currentColor"
        stroke="none"
      />
      <path d="M18.4 11a6.4 6.4 0 0 1-12.8 0" />
      <path d="M12 17.4v3.1M8.6 20.5h6.8" />
    </Stroke>
  );
}

export function CreateIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <path d="M11.2 4.8h1.6v6.4h6.4v1.6h-6.4v6.4h-1.6v-6.4H4.8v-1.6h6.4V4.8Z" />
    </Fill>
  );
}

export function BellIcon({ solid, ...p }: IconProps) {
  const body = "M12 3.1a5.9 5.9 0 0 0-5.9 5.9v4L4 16.4h16l-2.1-3.4V9A5.9 5.9 0 0 0 12 3.1Z";
  return solid ? (
    <Fill {...p}>
      <path d={body} />
      <path d="M9.6 17.8a2.4 2.4 0 0 0 4.8 0H9.6Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <path d={body} />
      <path d="M9.9 17.8a2.1 2.1 0 0 0 4.2 0" />
    </Stroke>
  );
}

export function BackIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M20 12H4.4M10.6 5.6 4.1 12l6.5 6.4" />
    </Stroke>
  );
}

export function CloseIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M5.2 5.2 18.8 18.8M18.8 5.2 5.2 18.8" />
    </Stroke>
  );
}

export function MoreIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <circle cx="5.4" cy="12" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="18.6" cy="12" r="1.75" />
    </Fill>
  );
}

/* -------------------------------------------------------- watch actions */

/**
 * Share: an arrow leaving an open tray. The app was using lucide's `Share2`,
 * the three-connected-nodes network glyph, which is a different symbol
 * entirely and one of the most visible mismatches on the watch page.
 */
export function ShareIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.75 10.8v8.45h16.5V10.8" />
      <path d="M12 14.6V3.3" />
      <path d="M7.6 7.5 12 3.1l4.4 4.4" />
    </Stroke>
  );
}

/** "Save to a list" -- the same mark as {@link ListPlusIcon}, one drawing. */
export function SaveIcon(p: IconProps) {
  return <ListPlusIcon {...p} />;
}

/** Queue this after whatever is playing now. */
export function PlayNextIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.6 6.4h16.8M3.6 11.2h16.8" />
      <path d="M3.6 15.4v5.2l4.4-2.6z" />
    </Stroke>
  );
}

/** Append to the end of the queue. */
export function QueueIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.6 6.4h11.2M3.6 11.2h11.2M3.6 16h6.4" />
      <path d="M14.8 12.9 20.2 16.4l-5.4 3.5z" />
    </Stroke>
  );
}

export function DownloadIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 3.3v11.3" />
      <path d="M7.6 10.2 12 14.6l4.4-4.4" />
      <path d="M3.75 18.9h16.5" />
    </Stroke>
  );
}

export function ScreenshotIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.75 7.5h3.9l1.6-2.4h5.5l1.6 2.4h3.9v12H3.75v-12Z" />
      <circle cx="12" cy="13.3" r="3.6" />
    </Stroke>
  );
}

export function SettingsIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m20 14.4-1.9-1.1a6.4 6.4 0 0 0 0-2.6L20 9.6l-2-3.5-2 1.1a6.5 6.5 0 0 0-2.2-1.3V3.5h-4v2.4A6.5 6.5 0 0 0 7.6 7.2l-2-1.1-2 3.5 1.9 1.1a6.4 6.4 0 0 0 0 2.6L3.6 14.4l2 3.5 2-1.1a6.5 6.5 0 0 0 2.2 1.3v2.4h4v-2.4a6.5 6.5 0 0 0 2.2-1.3l2 1.1 2-3.5Z" />
      <circle cx="11.8" cy="12" r="2.7" />
    </Stroke>
  );
}

export function ChevronDownIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m5.4 8.7 6.6 6.6 6.6-6.6" />
    </Stroke>
  );
}

/* ------------------------------------------------------- guide footer */

export function GlobeIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M3.75 12h16.5" />
      <path d="M12 3.75c2.1 2.3 3.2 5.2 3.2 8.25S14.1 18 12 20.25C9.9 18 8.8 15.05 8.8 12s1.1-5.95 3.2-8.25Z" />
    </Stroke>
  );
}

export function ShieldIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 3.1 4.6 6v6c0 4.2 3.1 7.6 7.4 8.9 4.3-1.3 7.4-4.7 7.4-8.9V6L12 3.1Z" />
      <path d="m8.9 11.9 2.3 2.3 4-4.4" />
    </Stroke>
  );
}

export function FlagIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M5.1 3.4v17.2" />
      <path d="M5.1 4.6h11.3l-1.9 3.9 1.9 3.9H5.1" />
    </Stroke>
  );
}

export function HelpIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.5" />
      <path d="M12 16.6h.01" strokeWidth={2.1} strokeLinecap="round" />
    </Stroke>
  );
}

export function SignInIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M10.2 3.75H4.6v16.5h5.6" />
      <path d="M14 7.9 18.1 12 14 16.1" />
      <path d="M18.1 12H8.4" />
    </Stroke>
  );
}

export function ForwardIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M4 12h15.6M13.4 5.6 19.9 12l-6.5 6.4" />
    </Stroke>
  );
}

export function TrendUpIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m3.6 16.4 5.3-5.3 3.4 3.4 6.4-6.4" />
      <path d="M14.6 8.1h4.6v4.6" />
    </Stroke>
  );
}

/* ------------------------------------------- the rest of the interface */

/** Vertical overflow, used on card rows rather than the masthead. */
export function MoreVerticalIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <circle cx="12" cy="5.4" r="1.75" />
      <circle cx="12" cy="12" r="1.75" />
      <circle cx="12" cy="18.6" r="1.75" />
    </Fill>
  );
}

/**
 * The verified tick that follows a channel name. Always solid.
 *
 * A plain filled disc with the tick knocked out of it, not the scalloped
 * rosette -- the rosette is the retired treatment and reads as dated and
 * muddy at the 14px this actually renders at.
 */
export function VerifiedIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <circle cx="12" cy="12" r="10" />
      <path
        d="m10.6 16.6-4.3-4.3 1.6-1.6 2.7 2.7 5.5-5.5 1.6 1.6Z"
        fill="var(--color-yt-bg, #0f0f0f)"
      />
    </Fill>
  );
}

export function CheckIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m4.6 12.4 4.8 4.8L19.4 7.2" />
    </Stroke>
  );
}

export function PlusIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 4.6v14.8M4.6 12h14.8" />
    </Stroke>
  );
}

export function MinusIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M4.6 12h14.8" />
    </Stroke>
  );
}

export function PlayIcon({ solid = true, ...p }: IconProps) {
  return solid ? (
    <Fill {...p}>
      <path d="M7.5 4.6 19.4 12 7.5 19.4Z" />
    </Fill>
  ) : (
    <Stroke {...p}>
      <path d="M7.9 5.4 18.6 12 7.9 18.6Z" />
    </Stroke>
  );
}

export function PauseIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <rect x="6.4" y="4.8" width="3.9" height="14.4" />
      <rect x="13.7" y="4.8" width="3.9" height="14.4" />
    </Fill>
  );
}

export function PlayCircleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M10.2 8.6 15.6 12l-5.4 3.4Z" fill="currentColor" />
    </Stroke>
  );
}

export function ChevronUpIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m5.6 14.8 6.4-6.4 6.4 6.4" />
    </Stroke>
  );
}

export function ChevronRightIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m9.2 5.6 6.4 6.4-6.4 6.4" />
    </Stroke>
  );
}

export function ChevronLeftIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M14.8 5.6 8.4 12l6.4 6.4" />
    </Stroke>
  );
}

/** Indeterminate progress. The spin comes from `animate-spin` at the call site. */
export function SpinnerIcon({ className = "h-6 w-6", ...rest }: IconProps) {
  return (
    <svg
      {...BASE}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="butt"
      {...rest}
    >
      <circle cx="12" cy="12" r="8.4" opacity="0.28" />
      <path d="M20.4 12a8.4 8.4 0 0 0-8.4-8.4" />
    </svg>
  );
}

export function RefreshIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M19.3 10.1A7.5 7.5 0 0 0 6.3 7.3L4.4 9.1" />
      <path d="M4.7 13.9a7.5 7.5 0 0 0 13 2.8l1.9-1.8" />
      <path d="M4.3 4.9v4.3h4.3M19.7 19.1v-4.3h-4.3" />
    </Stroke>
  );
}

export function TrashIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M4.8 6.4h14.4" />
      <path d="M9.3 6.4V4.1h5.4v2.3" />
      <path d="M6.6 6.4 7.5 20h9l.9-13.6" />
      <path d="M10.4 9.8v6.6M13.6 9.8v6.6" />
    </Stroke>
  );
}

export function CircleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
    </Stroke>
  );
}

export function AlertIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 3.6 1.9 20.4h20.2Z" />
      <path d="M12 9.5v4.6" />
      <path d="M12 17.1h.01" strokeWidth={2.1} strokeLinecap="round" />
    </Stroke>
  );
}

export function AlertCircleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 7.6v5" />
      <path d="M12 16.1h.01" strokeWidth={2.1} strokeLinecap="round" />
    </Stroke>
  );
}

export function CheckCircleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="m8.2 12.1 2.6 2.6 5-5.4" />
    </Stroke>
  );
}

export function CopyIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="8.4" y="8.4" width="11.2" height="11.2" rx="1.6" />
      <path d="M15.6 5.6V4.4H4.4v11.2h1.2" />
    </Stroke>
  );
}

export function ExternalLinkIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M13.4 4.6h6v6" />
      <path d="M19.4 4.6 11 13" />
      <path d="M17.2 13.6v5.8H4.6V6.8h5.8" />
    </Stroke>
  );
}

export function ClockIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="8.25" />
      <path d="M12 6.9V12l3.5 2.1" />
    </Stroke>
  );
}

export function CommentIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.6 4.6h16.8v11.6H8.1L3.6 20Z" />
    </Stroke>
  );
}

export function VolumeOnIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <path d="M4 9.2h3.6L12.4 5v14L7.6 14.8H4Z" />
      <path
        d="M15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </Fill>
  );
}

export function VolumeOffIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <path d="M4 9.2h3.6L12.4 5v14L7.6 14.8H4Z" />
      <path
        d="m15.6 9.6 4.8 4.8M20.4 9.6l-4.8 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </Fill>
  );
}

export function ShuffleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.4 6.6h3.3l9.6 10.8h4.3M3.4 17.4h3.3l3.1-3.5M13.6 9.6l2.7-3h4.3" />
      <path d="M17.8 3.4 21 6.6l-3.2 3.2M17.8 14.2l3.2 3.2-3.2 3.2" />
    </Stroke>
  );
}

export function FullscreenIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M4.4 9.4V4.4h5M19.6 9.4V4.4h-5M4.4 14.6v5h5M19.6 14.6v5h-5" />
    </Stroke>
  );
}

export function PipIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="3.4" y="5.1" width="17.2" height="13.8" rx="1.6" />
      <rect x="11.8" y="11.6" width="7" height="5.6" rx="1" fill="currentColor" stroke="none" />
    </Stroke>
  );
}

export function KeyboardIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="2.6" y="6.4" width="18.8" height="11.2" rx="1.8" />
      <path
        d="M6 9.8h.01M9.4 9.8h.01M12.8 9.8h.01M16.2 9.8h.01M18 9.8h.01M6 12.9h.01M9.4 12.9h.01M12.8 12.9h.01M16.2 12.9h.01M18 12.9h.01"
        strokeWidth={1.7}
        strokeLinecap="round"
      />
      <path d="M8 15.8h8" />
    </Stroke>
  );
}

export function UserIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="8.4" r="3.9" />
      <path d="M4.8 20.1a7.2 7.2 0 0 1 14.4 0" />
    </Stroke>
  );
}

export function SignOutIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M13.8 3.75H4.6v16.5h9.2" />
      <path d="M17.6 7.9 21.7 12l-4.1 4.1" />
      <path d="M21.7 12H9.8" />
    </Stroke>
  );
}

export function LockIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="4.9" y="10.3" width="14.2" height="9.6" rx="1.6" />
      <path d="M8.2 10.3V7.6a3.8 3.8 0 0 1 7.6 0v2.7" />
    </Stroke>
  );
}

export function FileIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M13.4 3.6H5.8v16.8h12.4V8.4Z" />
      <path d="M13.4 3.6v4.8h4.8" />
      <path d="M8.8 12.8h6.4M8.8 16.2h6.4" />
    </Stroke>
  );
}

export function ScaleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 4.1v15.8M6.6 19.9h10.8" />
      <path d="M4.2 7.4h15.6" />
      <path d="m4.2 7.4-2.4 5.6h4.8ZM19.8 7.4l-2.4 5.6h4.8Z" />
    </Stroke>
  );
}

export function SparkleIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="m12 3.4 1.9 5.1 5.1 1.9-5.1 1.9L12 17.4l-1.9-5.1L5 10.4l5.1-1.9Z" />
      <path d="m18.4 15.6.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9Z" />
    </Stroke>
  );
}

export function MoonIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M20 14.4A8.6 8.6 0 0 1 9.6 4 8.4 8.4 0 1 0 20 14.4Z" />
    </Stroke>
  );
}

export function PhoneIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="6.6" y="2.6" width="10.8" height="18.8" rx="2" />
      <path d="M10.6 18.4h2.8" />
    </Stroke>
  );
}

export function LiveIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
      <path d="M7.4 7.4a6.5 6.5 0 0 0 0 9.2M16.6 16.6a6.5 6.5 0 0 0 0-9.2" />
      <path d="M4.6 4.6a10.4 10.4 0 0 0 0 14.8M19.4 19.4a10.4 10.4 0 0 0 0-14.8" />
    </Stroke>
  );
}

export function VideoIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="2.6" y="5.6" width="13.4" height="12.8" rx="1.8" />
      <path d="m16 11 5.4-3.4v8.8L16 13Z" />
    </Stroke>
  );
}

export function PenIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M16.4 3.9 20.1 7.6 8.3 19.4l-4.6.9.9-4.6Z" />
      <path d="m14.2 6.1 3.7 3.7" />
    </Stroke>
  );
}

export function ListPlusIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M3.6 6.4h11.2M3.6 11.2h11.2M3.6 16h6.4" />
      <path d="M16.8 13.2v6.4M13.6 16.4h6.4" />
    </Stroke>
  );
}

export function UploadIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M12 16.4V5.6M8.2 9.4 12 5.6l3.8 3.8" />
      <path d="M4.6 15.4v4h14.8v-4" />
    </Stroke>
  );
}

export function SortIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M7.4 4.6v14.8M3.9 8.1 7.4 4.6l3.5 3.5" />
      <path d="M16.6 19.4V4.6M13.1 15.9l3.5 3.5 3.5-3.5" />
    </Stroke>
  );
}

export function GripIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <circle cx="9.4" cy="6" r="1.5" />
      <circle cx="14.6" cy="6" r="1.5" />
      <circle cx="9.4" cy="12" r="1.5" />
      <circle cx="14.6" cy="12" r="1.5" />
      <circle cx="9.4" cy="18" r="1.5" />
      <circle cx="14.6" cy="18" r="1.5" />
    </Fill>
  );
}

export function EnterKeyIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M20.4 4.8v8.4H5.2" />
      <path d="M9.4 9 5.2 13.2l4.2 4.2" />
    </Stroke>
  );
}

export function SquareIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="1.6" />
    </Stroke>
  );
}

export function BugIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <rect x="7.4" y="7.6" width="9.2" height="12" rx="4.6" />
      <path d="M9.2 7.6a2.8 2.8 0 0 1 5.6 0" />
      <path d="M7.4 11.4H3.9M20.1 11.4h-3.5M7.4 15.8H3.9M20.1 15.8h-3.5M6.4 6.2 8.6 8.4M17.6 6.2 15.4 8.4" />
    </Stroke>
  );
}

export function ActivityIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M2.8 12h4.1l2.6-7.2 4.4 14.4 2.6-7.2h4.7" />
    </Stroke>
  );
}

export function DatabaseIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <ellipse cx="12" cy="5.9" rx="7.4" ry="2.9" />
      <path d="M4.6 5.9v12.2c0 1.6 3.3 2.9 7.4 2.9s7.4-1.3 7.4-2.9V5.9" />
      <path d="M4.6 12c0 1.6 3.3 2.9 7.4 2.9s7.4-1.3 7.4-2.9" />
    </Stroke>
  );
}

export function CloudIcon(p: IconProps) {
  return (
    <Stroke {...p}>
      <path d="M7.2 18.4a4.3 4.3 0 0 1-.4-8.6 5.6 5.6 0 0 1 10.7-1.1 3.9 3.9 0 0 1 .5 9.7Z" />
    </Stroke>
  );
}

/** The reference's own wordmark badge, used where a source is attributed. */
export function SourceMarkIcon(p: IconProps) {
  return (
    <Fill {...p}>
      <rect x="1.6" y="4.8" width="20.8" height="14.4" rx="4" />
      <path d="M9.9 8.9 16.2 12l-6.3 3.1Z" fill="var(--color-yt-bg, #0f0f0f)" />
    </Fill>
  );
}
