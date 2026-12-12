# SPEC — youtubiy interface specification

## How to read this file

The brief asked for measurements taken from the live reference through a
headless browser. **That was not possible here** — `youtube.com` is
unreachable from this sandbox at the network edge, from both `curl` and
Chromium, and no reference screenshots were attached to the request. See
`STATUS.md` for the probe output.

So every value below carries its provenance, and nothing is dressed up as a
measurement that is not one:

| Tag | Means |
|---|---|
| **[locked]** | Measured and frozen in this project's fidelity contract during earlier work, and asserted by the test suite. A real measurement, taken when it could be taken. |
| **[built]** | Measured just now off this project's own running build with Playwright (`tools/ui-audit.mjs` → `reference/measured.json`). Tells you what the code actually does, not what the reference does. |
| **[judgement]** | Design knowledge, no live measurement behind it. Correct these first if anyone gets network access. |

Values marked **[built]** and **[locked]** together mean the code was verified
to produce the locked number.

---

## 1. Foundations

### Typography

| Token | Value | Provenance |
|---|---|---|
| Family | `"Roboto", "Tajawal", Arial, sans-serif` | [locked] |
| Source | Google Fonts, `css2?family=Roboto:wght@400;500;700` | [locked] — required by the brief |
| Body base | `14px / 20px`, weight 400, applied to `body` **only** | [locked] [built] |
| Video title (grid) | `16px / 22px`, weight 500, 2-line clamp | [locked] [built] |
| Metadata (channel, views, age) | `14px / 20px`, weight 400 | [locked] [built] |
| Watch-page title | `20px / 28px`, weight 700 | [locked] [built] |
| Duration badge | `12px`, weight 500, letter-spacing `0.5px` | [locked] [built] |
| Guide entry | `14px / 20px`, weight 400; active row 500 | [locked] [built] |
| Chip | `14px / 20px`, weight 500 | [locked] [built] |
| Mini-guide label | `10px / 14px` | [locked] |

**Never set `font-size` on `html`.** Tailwind's spacing scale is rem-based, so
a root font-size change rescales the whole layout — `h-14` stops being 56px.
Body copy goes on `body`. [locked]

### Colour — dark

| Token | Value | Used for |
|---|---|---|
| `--color-yt-bg` | `#0f0f0f` | page, masthead, guide |
| `--color-yt-raised` | `#282828` | menus, dialogs, popups |
| `--color-yt-surface` | `#272727` | chips, action pills |
| `--color-yt-hover` | `#3f3f3f` | pill/chip hover |
| `--color-yt-border` | `#303030` | dividers |
| `--color-yt-text` | `#f1f1f1` | primary text |
| `--color-yt-sub` | `#aaaaaa` | secondary text |
| `--color-yt-dim` | `#717171` | guide footer, tertiary |
| `--color-yt-search` | `#121212` | search field fill |
| `--color-yt-btn` | `#222222` | search submit |
| `--color-yt-blue` | `#3ea6ff` | links, sign-in |
| `--color-yt-placeholder` | `#1f1f1f` | thumbnail before image load |

All [locked] except `--color-yt-placeholder`, which is [judgement].

### Colour — light

| Token | Value |
|---|---|
| `--color-yt-bg` | `#ffffff` |
| `--color-yt-raised` | `#ffffff` (separated by shadow, not fill) |
| `--color-yt-surface` | `#f2f2f2` |
| `--color-yt-hover` | `#e5e5e5` |
| `--color-yt-border` | `#e5e5e5` |
| `--color-yt-text` | `#0f0f0f` |
| `--color-yt-sub` | `#606060` |
| `--color-yt-dim` | `#909090` |
| `--color-yt-search` | `#ffffff` with `1px` border `#cccccc` |
| `--color-yt-btn` | `#f8f8f8` |
| `--color-yt-blue` | `#065fd4` |
| `--color-yt-placeholder` | `#e5e5e5` |

All **[judgement]** — this palette could not be measured. It is the one place
in this document where a whole section is unverified, and it is also the
section most likely to contain an error.

Two values must invert with the theme rather than being flat colours:

| Token | Dark | Light |
|---|---|---|
| `--yt-hover-wash` (guide row hover) | `rgb(255 255 255 / 10%)` | `rgb(0 0 0 / 5%)` |
| `--color-yt-chip-active-hover` | `#ffffff` | `#000000` |

### Radii, shadows, motion

| Thing | Value | Provenance |
|---|---|---|
| Thumbnail | `12px` | [judgement] — note `rounded-xl` is **14px** in this project (`--radius` is `10px`), so thumbnails use an explicit `.yt-thumb` class |
| Duration badge | `4px` | [locked] |
| Chip | `8px` | [locked] |
| Action pill | `18px` (fully round at 36px tall) | [locked] |
| Guide entry | `10px` | [locked] |
| Search field | fully rounded (pill) | [locked] |
| Menus / dialogs | `12px` | [locked] |
| Menu shadow | `0 4px 32px rgb(0 0 0 / 50%)` dark, `/ 20%` light | [locked] dark, [judgement] light |
| Hover transition | `background-color 0.1s ease` | [locked] |
| Grid item entry | `opacity` fade `0.12s linear`, **no transform, no stagger** | [locked] |

Explicitly removed and not to be reintroduced: `hover:scale-*`,
`active:scale-*`, gradient avatars, image zoom on hover, stacked shadows,
frosted glass / `backdrop-blur`, translate-based entry animation. [locked]

---

## 2. Layout

### Masthead

| Property | Value | Provenance |
|---|---|---|
| Height | `56px` | [locked] [built] |
| Position | `fixed`, `z-index: 50` | [built] |
| Background | `--color-yt-bg` | [locked] [built] |
| Search field max-width | `732px` | [locked] |
| Search field height | `40px` | [locked] |
| Mic button | `40px` circle, `--color-yt-surface` | [judgement] |
| Logo slot | 26px mark + wordmark, `20px/700`, tracking `-0.6px` | original work |

### Guide (sidebar)

| Property | Value | Provenance |
|---|---|---|
| Expanded width | `240px` | [locked] [built] |
| Collapsed (mini) width | `72px` | [locked] |
| Entry height | `40px` | [locked] [built] |
| Entry radius | `10px` | [locked] [built] |
| Entry icon / gap | `24px` icon, `24px` gap | [locked] [built] |
| Entry padding | `0 12px` | [locked] |
| Mini entry | `64px` wide, `74px` tall, label `10px/14px` | [locked] |
| Divider | `1px` `--color-yt-border`, `12px 0` margin | [locked] |

### Grid

The reference sizes columns off a **minimum item width**, not off
breakpoint-counted columns — which is why it reflows smoothly instead of
jumping 1 → 2 → 3. Reproduced with `auto-fill`: [locked]

```css
grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
column-gap: 16px;
row-gap: 40px;
```

| Viewport | Content width | Columns | Column width | Provenance |
|---|---|---|---|---|
| 1440 (guide open) | `1152px` | 3 | `373.33px` | [locked] [built] |
| 768 | — | 2 | — | [built] |
| 390 | — | 1 (`--yt-grid-item-min: 100%`) | — | [locked] [built] |

At `≤656px` the grid switches to one full-width column and row-gap drops to
`24px`. [locked]

### Video card

| Part | Value | Provenance |
|---|---|---|
| Thumbnail | 16:9, `12px` radius | [judgement] |
| Duration badge | bottom-right, `4px` inset, `3px 4px` padding, `rgb(0 0 0 / 80%)`, white | [locked] [built] |
| Avatar | `36px` circle, flat colour (no gradient) | [locked] |
| Title | `16/22/500`, 2 lines, clamped | [locked] [built] |
| Meta | `14/20/400` `--color-yt-sub` | [locked] [built] |
| Compact variant | `flex gap-2`, thumb `168px` fixed, title `14px/20px/500`, channel `12px/18px`, **no avatar** | [locked] |

### Watch page

| Property | Value | Provenance |
|---|---|---|
| Total content width | `1754px` max | [locked] |
| Related column | `402px` | [locked] |
| Title | `20/28/700` | [locked] [built] |
| Action pill | `36px` tall, `18px` radius, `0 16px` padding | [locked] [built] |
| Related item thumb | `168px` wide | [locked] |

---

## 3. Behaviour

| Behaviour | Spec | Provenance |
|---|---|---|
| Guide collapse | Hamburger toggles 240px ↔ 72px mini guide on desktop; drawer overlay below `md` | [locked] |
| Mobile masthead | **No hamburger** — the bottom tab bar owns navigation on a phone | [judgement] |
| Chips row | Horizontally scrollable, sticky under the masthead at `top: 56px` | [locked] |
| Active chip | Inverted — `--color-yt-text` fill, `--color-yt-bg` text | [locked] [built] |
| Hover | Background-only change, `0.1s ease`. No scale, no lift, no shadow growth | [locked] |
| Theme | Three states — Device / Light / Dark. Device follows `prefers-color-scheme` **live**, via a `matchMedia` listener | [judgement] |
| Theme flash | Resolved in an inline `<head>` script before first paint; a `<body>` script is already too late | [judgement] |
| Skeletons | Opacity fade only, `0.12s`, no shimmer sweep, no stagger | [locked] |
| Player | Never reparented; iframe `src` and `key` must not change on re-render, or playback restarts | [locked] — asserted by `tools/capture-test.mjs` |
| Pressed state | The glyph **fills**; the control is **not** recoloured. `aria-pressed` carries the state | [locked] |
| Press feedback | `.yt-press` — scale 1 → 0.86 at 28% → 1.1 at 62% → 1, 300ms `cubic-bezier(0.2, 0, 0.2, 1)`. Opts out under `prefers-reduced-motion` | [judgement] |
| Icon buttons | Round, 40px (`.yt-icon-btn`) or 32px in panels (`.yt-icon-btn-sm`); background settles in `0.1s ease`. The account avatar is an avatar, not an icon button, and deliberately has no hover change | [locked] — asserted by `tools/fidelity-test.mjs` |
| Thumbnails | A thumbnail supplied on the record wins over one derived from the video id | [built] |

---

## 3b. Icon language

The single highest-impact fidelity rule in the project, and the one that
was wrong for the longest. Asserted by `tools/fidelity-test.mjs` on all
eight pages.

| Rule | Spec | Provenance |
|---|---|---|
| Grid | 24×24 `viewBox`, `aria-hidden`, `focusable="false"` | [locked] |
| Outline weight | `stroke-width: 1.5` | [locked] |
| Caps and joins | `butt` caps, `miter` joins — **never** round | [locked] |
| Selected / pressed | Solid `fill="currentColor"` via the `solid` prop, not a colour change | [locked] |
| Knockouts | Cut with `var(--color-yt-bg, #0f0f0f)` so they track the theme | [built] |
| Source | Hand-authored in `src/components/yt-icons.tsx`. **No third-party icon package may be used in a rendering surface** | [locked] |

The rule exists because `lucide-react` renders `fill="none"
stroke-width="2"` with round caps and joins. That is a different drawing
hand from the reference, and it reads as an imitation even when every box,
gap and font size measures correct.

`src/components/ui/*` still imports lucide. Those are shadcn primitives
and nothing in the app imports any of them; converting dead code would be
noise. If one is ever adopted, its glyphs must be converted first.

Nothing in this file was copied from the reference. Its assets are
off-limits under the brief and the site is unreachable from this sandbox.

---

## 3c. Motion

Asserted by `tools/fidelity-test.mjs`.

| Behaviour | Spec | Provenance |
|---|---|---|
| Press ripple | A circle from the contact point, `0.5s cubic-bezier(0.2, 0, 0.2, 1)`, `currentColor` at 0.22 alpha, scaling to cover the furthest corner and fading out. Clipped to the control via `overflow: hidden` on the host | [judgement] |
| Ripple hosts | `.yt-icon-btn`, `.yt-pill`, `.yt-chip`, `.yt-guide-item`, `.yt-mini-item` — one delegated `pointerdown` listener, not a per-call-site wrapper | [built] |
| Tooltip | Drawn by the app, never the OS `title`. Dark in **both** themes, 12px/500, `rgb(0 0 0 / 90%)`, 2px radius, 6px under the control, clamped into the viewport, 300ms delay, 0.1s fade | [judgement] |
| Navigation bar | 3px, `--color-yt-red`, fixed at `top: 0`, `z-index: 60`. Fills to 90% over 3s `cubic-bezier(0, 0.6, 0.3, 1)` and **waits** — the last 10% only on arrival | [judgement] |
| Chip overflow | A round arrow at whichever end is still scrollable, over a 60% fade of `--color-yt-bg`; gradient direction follows `[dir]` | [locked] |
| Menus | Fade only. **No** scale-from-95% — that is a component-library idiom | [locked] |
| Reduced motion | Ripple, press, tooltip fade and the progress bar all opt out under `prefers-reduced-motion: reduce`. They are feedback, not information | [judgement] |

### A trap worth recording

Component classes **must** live in `@layer components`. Unlayered CSS
outranks every Tailwind layer, so an unlayered `.yt-icon-btn { display:
grid }` silently defeated `sm:hidden` at its call sites and drew two
search buttons on top of each other at 768px. The only symptom was one
overlapping glyph at one viewport width.

---

## 3d. Saved state

A label shown to a human is prose, never a key. Any mapping from a
user-facing label to an internal value compares `trim().toLowerCase()`.
Where the same label is written in more than one file, a test must
cross-reference the copies.

Any surface that can hold zero items renders an empty state. A heading
with no rows and no empty state is a defect.

A formatter given no data returns an empty string. It never substitutes a
default that asserts a fact — an absent upload date is not "Just now".
Callers join their segments and drop the separator with the segment.

Grid thumbnails carry hover actions (watch later, add to queue) at the top
inline-end corner: 32x32, `rounded-lg`, `bg-black/80`, fading in over
0.1s. The saved badge fades out on hover so the two never overlap. Every
hover action also exists in the card's overflow menu.

Navigation is tested by clicking the control, not by visiting the URL it
produces.


## 3e. Chrome

Both dictionaries say the same things about this product: a rebrand that
sweeps one language and not the other leaves the app naming something it
is not. Every server function has a fixture guard, including the ones
behind transient UI -- a surface that never renders cannot be inspected.
A panel anchored to a control matches that control's box, not its
container's. Menu items are uniform; colour marks an item only if the
item is genuinely destructive, and every item carries its own glyph.

Anything read from device storage is untrusted shape, whatever its
TypeScript type says: a cast is not a check. Stored collections are
normalised at the boundary, records that cannot be used are dropped, and
records missing only a label still render with one. No component derives
a value from a field it has not established is present -- a throw while
rendering shared chrome blanks every page, not one.

A control rail may only overlay the media it belongs to when there is no
room beside it. Where it overlays, everything else the frame draws --
the caption, and anything the player renders full-bleed -- insets to
clear it. A list row is sized by its content, not by the largest
thumbnail available: library and playlist rows use the compact row. A
badge that is true of every item on a surface is not shown there. A
horizontally scrolling row's children never shrink. A failed image hides
itself rather than painting the browser's broken-image glyph. Tooltips
are app-drawn: no `title` attribute reaches shipped markup.

The guide highlight reflects the current page and nothing else. Home,
Shorts, Subscriptions and each library shelf light their own item;
search, watch, channel and playlist light none. The highlight is set by
the URL-to-state effect, not only by click handlers, so a deep link and a
reload agree with a click.

Menus, dialogs, popovers and the miniplayer take their elevation from
`--yt-menu-shadow` via `.yt-menu-shadow`: one layer, never inlined,
never stacked. The token is 50% black in dark and 20% in light.

No `backdrop-filter` anywhere in the product.

Background play keeps *playing* audio alive when the tab is hidden. It
never starts playback. A video the user paused, finished, or never
started stays that way — the resume fires only from the playing or
buffering state, read from the embed rather than assumed.

A hover state is part of the design. Text and icons must stay legible
under the cursor in both themes; `hover:text-white` is only valid on a
surface that is dark in both.

Every server function has a fixture guard. A surface that renders empty
under fixture cannot be audited, and will be scored clean while broken.


## 4. Brand

The project's own branding, restored at the owner's request after an
earlier pass had replaced it:

- **Name** — youtubiy, in `brandName` (en + ar), the document title, OG tags,
  the apple-touch title and the policies pages. It matches the deployed
  domain, `youtubiy.vercel.app`.
- **Mark** — a red (`#FF0000`) rounded rectangle, `28x20`, `rx=5`, with a
  white play triangle. `LogoIcon` in `src/components/icons.tsx`, rendered at
  `h-5 w-7` in the header and the mobile drawer.
- **Shorts glyph** — a stack of portrait cards.
- **Favicon** — `public/favicon.svg`, the same mark.

Note for the owner: that mark is close to the reference's, which is a
registered trademark. It is yours to decide for your own project, and it
is what the repository had before; flagging it once rather than silently
leaving or silently changing it.

No asset, font, stylesheet or markup was taken from the reference site;
nothing could be, since it is unreachable. Roboto is loaded from Google
Fonts, as the brief requires.

One name remains in the codebase and is not branding: the Firestore database
id in `src/lib/firebase.ts`, which is infrastructure and cannot be renamed
without breaking the backend. Hostnames (`youtube.com`,
`youtube-nocookie.com`) also remain in the playback diagnostic, because they
are the literal strings a user needs in order to fix a DNS setting.
