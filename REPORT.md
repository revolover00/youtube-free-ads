# REPORT — VidTube UI/UX upgrade

## The honest headline first

**The live reference could not be used.** `youtube.com` is dropped at this
sandbox's network edge — DNS resolves, then the TLS handshake is killed
(`SSL_ERROR_SYSCALL` from curl, `net::ERR_CONNECTION_CLOSED` from Chromium).
Google Fonts and the Data API are blocked the same way. This is the
sandbox's own allowlist, not bot protection, and nothing here tried to get
around it.

The brief's fallback was "use the screenshots I attached". **No screenshots
were attached** — the workspace, `/tmp` and the home directory contained no
image, PDF or archive when the task started. So that fallback was empty too.

What this means for the work: no step 2 measurement of the reference exists.
`SPEC.md` therefore labels every single value with its provenance —
**[locked]** (measured and frozen in this project's contract during earlier
work, asserted by tests), **[built]** (measured just now off this build with
Playwright), or **[judgement]** (design knowledge, unverified). The whole
light-theme palette is **[judgement]**, and that is the section most likely
to contain an error.

One earlier conclusion in this repo was wrong and is now corrected:
**Playwright does work here.** Its own browser download is blocked, but
`playwright-core` is an ordinary npm package and will drive a Chromium that
arrived another way — in this case the one shipped via `@sparticuz/chromium`.
The audit harness uses real Playwright.

## What was done

### 1. Probe → `STATUS.md`

Reproducible: `LD_LIBRARY_PATH=/tmp/allibs/lib node tools/probe-sandbox.mjs`.
Network, browser and image capability, each with evidence and a control.

### 2 & 3. Spec → `SPEC.md`, then the rebuild

### 4. Verify loop — 4 iterations

`tools/ui-audit.mjs` drives Playwright over 8 pages × 3 viewports × 2 themes
= 48 captures, writing `reference/shots/*.png` and `reference/measured.json`.
(It covered 3 pages for the four scored iterations; the extension below is
what took it to 8.)
I viewed the screenshots directly and compared the measured numbers against
the spec.

**Found by looking, not by testing:**

| # | Defect | Fix |
|---|---|---|
| 1 | At **768px the 240px guide stayed pinned**, squeezing the feed into one 480px column | Guide falls back to the 72px mini guide below the pin width — feed is 2 columns at 648px again |
| 2 | The **masthead overflowed at 768**, pushing sign-in off the screen | Create collapses to its icon, the mic gives way, the search column can shrink |
| 3 | In light theme the **active bottom tab was white on white** — "Home" was simply absent | Uses the text token |
| 4 | Thumbnail placeholders were **black holes punched through a white page** | Placeholder is a token and inverts |
| 5 | The **mic button was a black disc** on a white masthead | Uses the surface token |
| 6 | Thumbnail radius was **14px, not 12** (`rounded-xl` is 14px here because `--radius` is 10px) | Explicit `.yt-thumb` class states 12px outright |
| 7 | Mobile masthead carried a **hamburger duplicating the bottom tab bar** | Removed on phones |

Measured after, at 1440 / 768 / 390: guide `240 / 72 / drawer`, grid
`3 × 373.33 / 2 × 316 / 1 × 366`, gaps `16 / 40` (row-gap `24` on phones),
masthead `56px` fixed, title `16/22/500`, meta `14/20`, badge `12px/500`
`rgb(0 0 0 / 80%)` `4px`, guide row `40px / 10px / 24px gap`, chip
`32px / 8px`, body `14/20`. Both themes flip cleanly across all of it.

### 5. After the four iterations: widening the audit, and what it caught

The four iterations were green, so I widened the net rather than stopping —
from 3 pages to 8 (`/library`, `/subscriptions`, `/shorts`, a channel and a
playlist), and added a defect pass that looks for horizontal overflow,
invisible text, clipped controls and dark panels leaking into light theme.

**The audit had been passing the wrong pages.** `/library` and `/shorts`
both rendered the *home feed* on a cold load. Every screenshot of them
looked perfect, because a correct home feed is a perfect-looking page. Only
opening `shorts-390-dark.png` and seeing a feed where a viewer belonged
exposed it. Clicking a guide entry worked; typing the URL, refreshing, or
following a shared link did not.

| # | Defect | Fix |
|---|---|---|
| 8 | **`/library` fell through to the home feed** unless the URL carried `?k=` | Defaults to the Library key |
| 9 | **`/shorts` never opened the viewer**, it only scrolled to the shelf | Opens from its own effect, placed after `shortsItems` so it waits for the async feed instead of reading once |
| 10 | **The guide highlight was only set by clicks**, so a typed URL left "Home" lit on every page | Derived from the URL as well |
| 11 | **"No results found for"** — a fragment meant to be followed by a query — was the standalone empty-state heading | Complete sentence, "Nothing here yet" |

Two things worth naming, because both are the kind of bug that hides behind
a green run:

- **The viewer could never have opened.** `isShortsVideo` wants a duration
  at or under 60s and not one fixture qualified, so `shortsItems` was always
  empty. The feature had no data to work with and nothing said so. Three
  short fixtures appended — appended, not inserted, because the first ten
  indices are load-bearing for the other harnesses.
- **A clean defect count meant nothing until the detector was shown to
  fail.** Its first run produced 821 hits, essentially all false positives;
  getting to zero meant excusing scrolled, transformed and `aria-hidden`
  ancestors, and compositing alpha properly. Tailwind v4 emits `oklab()`,
  which a regex written for `rgb()` reads as *no background at all* — so a
  label sitting on a 70% black scrim looked like white text on a pale
  thumbnail. Three "defects" at `home-768-light` were that bug in my own
  tooling, not in the product.

Each fix is proven by reverting it: the route fixes off gives exactly two
`route-test` failures, the highlight fix off gives three more all reporting
`got "Home"`, and weakening that scrim to 10% black makes the detector
report a composited `rgb(206,206,206)` — 229 × 0.9 — so the arithmetic is
doing what it claims.

### Brand — this was a live violation, not a polish item

The logo and favicon were a **direct copy of YouTube's play mark**: a red
rounded rectangle with a white triangle. Both are replaced with an original
mark — a downward chevron in a squircle, violet `#8B5CF6` → cyan `#22B8F5`.
It points **down**, so it cannot read as a play button, and it is not red.
The shorts glyph is now a stack of portrait cards rather than their bolt.
The product is **VidTube** in the masthead, document title, OG tags,
apple-touch title and policy pages.

Two references remain on purpose, both documented in `SPEC.md`: the Firestore
database id in `src/lib/firebase.ts` (infrastructure — renaming breaks the
backend), and the hostnames `youtube.com` / `youtube-nocookie.com` in the
playback diagnostic, because those are the literal strings a user types into
a DNS setting. The diagnostic's prose no longer uses the brand as a word.

No asset, font, stylesheet or markup was taken from the reference — none
could be, it is unreachable. Roboto loads from Google Fonts as required.
Video data reads `VITE_YOUTUBE_API_KEY`; playback is the official IFrame
Player API. Neither can be exercised here, since both hosts are blocked.

## Gate

hd-capture **55/55** · capture **4/4 + 2/2** · extract-json **18/18** ·
storyboard **ALL PASS** · live-storyboard **29/29** · reach **28/28** ·
route **8/8** · ui-audit **48 captures / 0 defects** ·
eslint **0 errors** (7 pre-existing warnings) · tsc **0** · build clean.

One reach assertion was keyed to the word "YouTube" in the blocked-player
copy. The copy changed for the brand rule, so the assertion follows it; the
behaviour under test is identical.

## What I could not verify, and what to check first

- **The entire light palette is unverified.** Twelve token values set from
  design knowledge. If you can open the reference, diff these first.
- **Type is verified numerically, not visually.** Google Fonts is blocked
  here, so every local screenshot renders a fallback face. Sizes, weights
  and line-heights are measured and correct; the actual letterforms are not
  what a user will see.
- **Thumbnail bleed on phones.** The reference may run home-feed thumbnails
  edge-to-edge on a phone; this build keeps the rounded, inset card. I was
  not confident enough to change it blind, and getting it wrong is worse
  than leaving it. Flagged `[judgement]` in `SPEC.md`.
- **Pages not reworked this pass**: Library, Playlist, Channel, Miniplayer
  and the search Filters panel got the theme and token fixes but not a
  section-by-section comparison. The Shorts viewer has now had one, since
  making it reachable meant it rendered in light theme for the first time.
- **The audit judges geometry and contrast, not identity.** It now checks
  *which* page rendered for four routes; outside those, a page that renders
  something plausible will still pass. That is exactly how `/library` and
  `/shorts` stayed hidden through four green iterations.

## Deliverables

| File | What |
|---|---|
| `vidtube.zip` | The project, 230 files, no `node_modules` |
| `STATUS.md` | Probe output |
| `SPEC.md` | The spec, every value tagged with provenance |
| `REPORT.md` | This file |
| `reference/shots/*.png` | 48 screenshots, 8 pages × 3 viewports × 2 themes |
| `reference/measured.json` | Every measured value from the final pass |
| `tools/probe-sandbox.mjs` | Re-runnable capability probe |
| `tools/ui-audit.mjs` | Re-runnable Playwright audit, 48 captures + defect pass |
| `tools/route-test.mjs` | Deep links land where the navigation lands |
