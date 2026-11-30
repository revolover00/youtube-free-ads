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

`tools/ui-audit.mjs` drives Playwright over 3 pages × 3 viewports × 2 themes
= 18 captures, writing `reference/shots/*.png` and `reference/measured.json`.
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
- **Pages not reworked this pass**: Library, Playlist, Channel, Shorts
  viewer, Miniplayer and the search Filters panel got the theme and token
  fixes but not a section-by-section comparison.

## Deliverables

| File | What |
|---|---|
| `vidtube.zip` | The project, 230 files, no `node_modules` |
| `STATUS.md` | Probe output |
| `SPEC.md` | The spec, every value tagged with provenance |
| `REPORT.md` | This file |
| `reference/shots/*.png` | 18 screenshots, 3 pages × 3 viewports × 2 themes |
| `reference/measured.json` | Every measured value from the final pass |
| `tools/probe-sandbox.mjs` | Re-runnable capability probe |
| `tools/ui-audit.mjs` | Re-runnable Playwright audit |
