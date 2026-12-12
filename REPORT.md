# REPORT — youtubiy UI/UX upgrade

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

### 6. Brand restored, and the pages that had never rendered

You asked for the logo and the name back, so the red mark, the youtubiy
wordmark and the original favicon are restored everywhere they appear:
header, mobile drawer, policies page, player metadata, document title.

Then the honest part. This report previously said Library, Playlist,
Channel, Miniplayer and Filters had "theme and token fixes but not a
section-by-section pass". The reason they never got one is worse than not
getting round to it: **three of them could not render at all.** Channel,
playlist, search and the comment list had no fixture, so with the network
blocked the channel page drew a nameless header over "0+ videos" and the
playlist page drew an error. Adding the fixtures is what made the real
defects visible, and they were not small:

| # | Defect | Fix |
|---|---|---|
| 12 | **Subscriptions showed skeletons forever.** With no channels there is nothing to fetch, so the feed stayed null — and the empty state was tested *after* the loading state, so it could never be reached | Empty state is checked first |
| 13 | **The Shorts shelf cut the grid after 4 cards in a 3-column layout**, leaving an orphan and two empty cells | The column count is measured from the element, not guessed |
| 14 | **The playlist header was white-on-white in light theme** — `text-white` on `bg-yt-raised`, which is `#fff` there | An intentionally dark panel in both themes, as the reference does it |
| 15 | **Playlist rows used the search-results row** — a 256px thumbnail and an 18px title — making every row 142px tall | The compact renderer, as used in the watch rail |
| 16 | **The blocked-network panel painted `bg-yt-bg`**, turning the player into a white hole in light theme | The player box is black in both themes |
| 17 | **Shorts card titles sat beside their scrim, not inside it**, so a thumbnail that failed to load left white text on a pale placeholder | The scrim wraps the text |
| 18 | `Subscriptions` was clipped in the mini guide and in the mobile tab bar | The rail item was 64px inside a 72px rail; the tab label was capped at 56px in a 78px tab |

The column bug is worth naming precisely, because it is the same shape as
the routing bugs: the count came from an effect keyed on a *ref object*,
which React never changes, so it ran once while the ref was still null and
never ran again. The value stayed at its initial guess of 4 forever. It
happened to be right at 1920px, which is presumably why it survived.

One more tooling correction: a CSS gradient is a `background-image`, so an
audit reading only `background-color` saw "no background" and blamed the
thumbnail underneath — three reported defects were that bug in my own
tool, not in the product. It declines to guess now rather than report a
contrast number that is not true.

### Brand — the earlier rename, and why it is reverted

The logo and favicon were a **direct copy of YouTube's play mark**: a red
rounded rectangle with a white triangle. Both are replaced with an original
mark — a downward chevron in a squircle, violet `#8B5CF6` → cyan `#22B8F5`.
It points **down**, so it cannot read as a play button, and it is not red.
The shorts glyph is now a stack of portrait cards rather than their bolt.
The product is **youtubiy** in the masthead, document title, OG tags,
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

### 7. The drawing language — why it still read as an imitation

You said it was still only a resemblance: the small icons, the animation,
buttons like Like, the spacing, every inch. You were right, and the reason
was not geometry.

Every glyph in the product came from `lucide-react`. Lucide renders
`fill="none" stroke="currentColor" stroke-width="2"` with round caps and
round joins — a soft, thick, uniformly rounded style. The reference draws
crisp geometry roughly 1.5px thick with mitred corners, and fills solid for
selected and pressed states. I dumped the live SVGs on `/watch` and all
fourteen came back identical on that point. That is why the layout could
measure correct to the pixel and still read as an imitation: the boxes were
right and every mark inside them was drawn in the wrong hand.

`src/components/yt-icons.tsx` is new — 86 glyphs on a 24×24 grid, with a
`Stroke` helper (1.5px, `butt` caps, `miter` joins), a `Fill` helper, and a
`solid` prop for the filled states. Every path is written for this project.
Nothing is copied from the reference: its assets are off-limits under the
brief, and the site is unreachable from here regardless.

All 17 rendering surfaces were converted. The shadcn primitives under
`src/components/ui/` still import lucide and were deliberately left alone —
nothing in the app imports a single one of them.

Three glyphs needed magnified sightings rather than a check, because at
1× they all looked fine:

| Glyph | Was | Now |
|---|---|---|
| Shorts | a thin pill, then still narrow at 11 wide | a 13×19 upright frame with a legible wedge |
| Trending | a teardrop with a droplet inside it | a notched outline with an inner tongue — the notch is what makes a flame a flame |
| Verified | the retired scalloped rosette, muddy at the 14px it renders at | a plain filled disc with the tick knocked out |

One symbol was simply the wrong picture: the Share control on the watch
page was lucide's `Share2`, a three-node network graph. Share is an arrow
leaving a tray. That one had been sitting in the most-looked-at row on the
site.

**Pressed states.** The reference fills the thumb when you like something;
it does not recolour the control. Both thumbs had been tinted
`text-yt-blue` instead. They now fill, carry `aria-pressed`, and play a new
`.yt-press` animation — a dip to 0.86 then a 1.1 overshoot over 300ms,
which reads as the button taking the press. The old `pop` was a single 1.25
bulge, which reads as a decoration played at you. `.yt-press` opts out
under `prefers-reduced-motion`, because it is feedback, not information.

**Three things found by sighting that no check had caught:**

1. **57 broken images.** `Feed.tsx` built every thumbnail URL from the
   video id and discarded any thumbnail the record already carried. Under
   the UI fixture that threw away self-contained data URIs in favour of
   `i.ytimg.com`, which is blocked here — so broken-image placeholders were
   painting across home, watch, channel, playlist and shorts while the
   audit scored all of them at zero defects. A caller that supplies a
   thumbnail means it; the supplied one now wins.
2. **The masthead lit up at three speeds** — Tailwind's 0.15s default on
   some buttons, the locked 0.1s on others, and no transition at all on a
   third group. New `.yt-icon-btn` with `sm` and `filled` variants settles
   everything at 0.1s.
3. **Five surviving `group-hover:scale-105` thumbnail zooms** in Channel,
   Library and Feed shorts cards. The locked contract says hover changes
   background and nothing else. These sat in code paths that never rendered
   during an audit, which is exactly how they survived every previous round.

**`tools/fidelity-test.mjs`** is new, and exists because the audit proves
nothing is *broken* while saying nothing about whether the thing is still
the *shape it was specified to be*. 43 assertions: control heights and
radii, the type ramp, the motion rules, glyph drawing style and broken
images, across all eight pages.

It was wrong twice while I was writing it, and both times the product was
right:

- It read `transition-property` without reading `transition-duration`.
  `transition-property: all` with a 0s duration is the global default here
  and animates nothing, so it reported five cards as zooming when none
  were. Fixed to pair each property with its own duration.
- It selected icon buttons by the class they were *supposed* to carry, so
  when the N-FAIL dropped that class the button vanished from its own
  check and the check passed. Fixed to select by what the control *is* —
  round, square, 32–48px. The strengthened version immediately exposed a
  third speed variant I had missed on the mic button.

**N-FAIL proofs for this round** (deliberate regressions, confirmed to
fail, then reverted):

| Regression | Caught as |
|---|---|
| lucide `Menu` back in the masthead | `lucide-menu`, `round-cap`, `2px-stroke` |
| `group-hover:scale-105` back on a thumbnail | five zooming `img` elements named |
| Like button recolours instead of filling | thumb `fill` stayed `none`, `aria-pressed` stuck at `false` |
| thumbnail override restored | 78 broken images across 5 pages, URLs printed |
| mic button back to Tailwind's 0.15s | `expected ["0.1s"], got ["0.15s","0.1s"]` |

That is eleven N-FAIL proofs standing across the project.

**Still on the honest list.** The account avatar is the one round control
in the masthead with no hover transition — that is deliberate, it is an
avatar rather than an icon button, and the check is written to allow it.
The light palette remains a judgement call. Typefaces still render as a
fallback locally because Google Fonts is blocked from this sandbox.

### 8. The motion — what the reference does that this did not

You said it was still incomplete and the animations were different. The
honest summary of what I found: outside the like button, this interface
answered input by swapping a background colour and nothing else. Four
behaviours the reference performs constantly had no equivalent here at
all.

**The press ripple.** A circle grows from where your finger or cursor
landed and fades as it goes. It is clipped to the control's own shape, so
a round button ripples round and a pill ripples pill-shaped without any
per-control code — the clipping does that work. `src/lib/ripple.ts`
attaches a single delegated `pointerdown` listener for the whole
document rather than a wrapper component: the controls that need this
span seventeen files and several hundred call sites, and threading a prop
through all of them is a large diff that is easy to get half-right.

**Tooltips.** The product was using the `title` attribute, which hands
the job to the operating system — the wrong typeface, drawn at the
cursor rather than under the control, after a delay the page does not
control. The reference never shows an OS tooltip. `src/lib/tooltip.ts`
draws its own. It could not be a `::after` pseudo-element, because the
ripple had just given those same controls `overflow: hidden` and a
pseudo-element would be clipped to the button.

**The navigation progress bar.** The thin red line across the top of the
window. It fills toward 90% and waits there rather than running to the
end on a timer, because the bar is a claim that work is in progress and
reaching 100% before the work finishes would be a false one. The last
10% only happens when the content lands.

**Chip row arrows.** An overflowing chip row looked like a row that
simply ended. There is now a round arrow at whichever end is still
scrollable, over a fade of the page background. The fade is written in
logical directions, so an Arabic reader gets it on the correct side.

Card overflow menus also stopped scaling from 95% on open. That is a
component-library idiom; the reference fades.

**Two defects found by magnifying the masthead.** Neither is an
overflow, invisible text, or a clipped control, so the audit scored both
clean at every viewport:

| Defect | Cause |
|---|---|
| Two search buttons drawn on top of each other at 768 | **My own regression from the previous commit.** `.yt-icon-btn` was unlayered CSS, and unlayered rules outrank *every* Tailwind layer — so its `display: grid` silently defeated `sm:hidden` at the call site. Moved into `@layer components`. |
| The Create button sitting on the search button's rounded end | The search form had the default `min-width: auto` and refused to shrink below its content, overflowing its parent by 31px |

The first of those is worth dwelling on: adding a component class in plain
CSS quietly disabled a responsive utility everywhere that class was used,
and the only symptom was two glyphs on top of each other at one width.

**The harness grew to 73 assertions** and gained a control-overlap pass
at three viewports, which is what would have caught both of the above.

**It also had a bug worth reporting.** During the first N-FAIL run,
clicking a chip arrow that deliberately did not exist threw, and the
exception aborted the whole run — so every assertion after that point,
including all six progress-bar checks, never executed and the run
*looked* like it had simply stopped. A harness that stops early is
indistinguishable from a harness that passed if you only read the exit.
It now reports a missing control as a failure and keeps going. With that
fixed the same N-FAIL produced 17 failures instead of 11.

**N-FAIL proofs for this round:**

| Regression | Caught as |
|---|---|
| ripple listener not installed | 3 controls fail to ripple, 3 fail their clipping |
| tooltip listener not installed | no drawn tooltip, no position, no 12px |
| progress bar pinned off | 4 bar assertions fail |
| chip arrows rendered off | forward arrow missing, scroll and return-arrow fail |
| search form `min-w-0` removed | `Search/Create 15px` at 768, clean at 1440 and 390 |

Sixteen N-FAIL proofs now stand across the project.

**Still honest about what is not done.** Thumbnail hover actions — the
Watch later and queue buttons the reference slides into the top-right
corner of a thumbnail on hover — are not built. The player's own controls
are inside an iframe this app does not own, so their motion cannot be
matched. Library's populated state is still unverified because it is
state-driven rather than fixture-driven.

## 9. The saved-state pass

Everything up to here was audited on a feed the app had just fetched. The
library is drawn from `localStorage`, so every earlier run saw it empty,
and empty is the one state where none of its bugs are visible. Seeding it
first produced three defects.

**Two sidebar items were dead.** Clicking *Liked videos* or *Your videos*
went to the home feed. The guide passes a translated label, and `App.tsx`
looked it up in a hand-written list with `===`. i18n said `"Liked videos"`;
the list said `"Liked Videos"`. One letter, no match, fall through to the
final `else`, navigate home. The three other library items matched by
luck, which is why this survived twelve route assertions — all of them
visited `/library?k=...` directly, a URL no user ever types.

**The same drift blanked two pages.** `LibraryPage`'s `normalizeKey` holds
its own third copy of those labels. Reached by URL, *Liked videos* and
*Your videos* rendered a correct heading, zero rows, and no empty state.
Not an error — just nothing, which reads as a broken app.

Both now compare labels as prose (`trim().toLowerCase()`). A label is
human text; it is not a stable key, and any code that treats it as one is
waiting for a translator to change a capital letter.

**Every saved row claimed to be new.** Watch Later, Liked and History all
captioned their videos *Just now*. The metadata cache keeps title, channel
and duration but no upload date, and `timeAgo()` treated *absent* as
*zero*, confidently dating videos that could be years old. It now returns
nothing when it has no date, and the three call sites join their segments
rather than printing a separator for a part that is not there. This is the
same failure as `effectiveBg()` inventing twelve defects from a background
it could not resolve: **when a function cannot know something, it must say
nothing, not guess.**

Grid thumbnails also gained the two hover actions the real product has —
watch later and add to queue — with the *Saved* badge fading out so the
two never contend for the same corner. Both actions already existed in the
overflow menu and stay there, because a hover-only control does not exist
for anyone without a pointer.

The suite went from 73 to 102. The new assertions click the guide item
instead of visiting its URL, check each shelf against a seeded store, and
reject any row that says *Just now* without a date. Fourteen of them fail
against the previous commit.

One harness bug worth recording: the first N-FAIL reported six failures
and stopped. An unguarded `page.click` on the deliberately-removed button
threw, and the remaining assertions never ran — a suite that aborts looks
exactly like a suite that passed. The same mistake, in the same file, as
round 29. Clicks that can legitimately be missing are now guarded and
report the absence as a failure.


## 10. Clearing the declared gaps

Three of the four items this report listed as unverified are now closed,
and closing them turned up four more defects — which is the point of
writing the list down.

**Search had never rendered.** `searchPage()` was the last server function
without a fixture guard, so under `YT_UI_FIXTURE` both `/results` and
`/subscriptions` returned nothing. Every audit that visited those routes
had been photographing an empty page and scoring it clean. With a fixture
behind it, `/results` went from 0 cards to 17, including the channel and
playlist cards that only search produces.

**And then the guide turned out to be lying.** With search finally
visible, the sidebar showed *Home* highlighted on a search results page.
The same on `/watch`, `/channel` and `/playlist`. The click handlers
cleared the highlight correctly; the URL-to-state effect that runs on a
deep link or a reload did not, and on a cold load `activeNav` starts at
`"home"`. Four branches now own the highlight, and all eight routes are
asserted.

**The shadow token had no consumers.** `--yt-menu-shadow` was defined in
all three palettes during the theme work and never used. Sixteen
surfaces inlined the dark value, and nine stacked a second `shadow-black`
on top of it, so light theme got a 50% shadow plus an extra layer where
the spec asks for 20%. One utility class now reads the token.

**The miniplayer vanished under the cursor.** Its title used
`hover:text-white` on a themed background. In light theme that is white
on `#f2f2f2` — contrast 1.13. No audit had caught it because no audit
hovers, which is the same blind spot as auditing the Library empty: a
state the harness never enters cannot be judged. The assertion now hovers.

Worth stating plainly: the contract check I wrote for stacked shadows
initially passed against a deliberately stacked value, because it only
inspected rendered elements and no menu was open. It now counts the
layers on the class itself. A check that can only see the easy case is
not much better than no check.


## Gate

hd-capture **55/55** · capture **4/4 + 2/2** · extract-json **18/18** ·
storyboard **ALL PASS** · live-storyboard **29/29** · reach **28/28** ·
route **12/12** · ui-audit **48 captures / 0 defects** ·
fidelity **171/171** ·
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
- ~~**The Library page still has no content to review.**~~ Resolved. It is
  now seeded from `localStorage` in the suite and checked populated, which
  is what exposed the blank-page and "Just now" defects.
- ~~**Miniplayer and the search Filters panel**~~ Resolved. The miniplayer
  has had its pass — hovering it in light theme turned the title white on
  near-white, which is fixed and asserted. There is no separate Filters
  panel; search filtering is the chip row, already covered.
- **Channel and playlist are reviewed against fixture data**, not real
  data. The layout is verified; the behaviour of real API shapes is not.
- **Search results are reviewed against a fixture**, like channel and
  playlist. Layout and the three result kinds are verified; the behaviour
  of real API shapes is not.
- **Hover and focus states are only spot-checked.** The miniplayer case
  showed that a state no screenshot captures can hide an invisible-text
  defect indefinitely. Only the miniplayer title, the thumbnail actions
  and the chip arrows are asserted hovered.

- **The audit judges geometry and contrast, not identity.** It now checks
  *which* page rendered for four routes; outside those, a page that renders
  something plausible will still pass. That is exactly how `/library` and
  `/shorts` stayed hidden through four green iterations.

## 11. Background play overruled the pause button

Reported from the live site: pause a video, switch tab, and it starts
playing again.

`YouTubePlayer` listens for `visibilitychange` and, when the tab goes
hidden, posts `playVideo` to the embed — three times, at 0, 200 and
600 ms, to beat the browser's own pause. It never asked what the player
was doing. Pausing and switching tabs therefore restarted the video, and
`backgroundPlay` defaults to **true**, so this was every user.

The feature's intent is "do not let the browser stop my audio". It was
implemented as "always play", and those are only the same thing while the
user never presses pause.

The embed already reports its state — `infoDelivery` and `onStateChange`
both carry a `playerState`, and the component was reading them to detect
the end of a video. It just never kept the value. It now does, and the
resume only fires from *playing* or *buffering*; paused, ended, cued and
unstarted are left alone.

Verified by standing in for the cross-origin `contentWindow`, seeding the
reachability cache so an iframe mounts at all in this sandbox, telling
the app what the player is doing, then hiding the tab and counting the
`playVideo` commands: 3 when it was playing, 0 in every other state.
Against the previous commit the paused, ended and unstarted cases all
get 3 — the reported bug, reproduced.

This is the same shape as `timeAgo` inventing "Just now" and
`effectiveBg` inventing twelve defects: **code acting on a fact it never
established.** Here it cost the user control of their own player.


## 12. What sighting the screenshots found that the audits did not

`ui-audit` reported 48 captures and 0 defects. `fidelity-test` reported
125 of 125. Both were telling the truth about the questions they encode,
and the UI was still visibly wrong in six places. Every defect below was
found by opening a screenshot and looking at it.

| What was wrong | Why no audit saw it |
| --- | --- |
| The Shorts action rail was drawn *inside* the 9/16 frame, covering the video and running its labels through the blocked-network text | No check compared the rail's box to the frame's box; both were individually well-formed |
| Library rows were 144px tall around ~46px of text, leaving most of each row empty | Geometry checks assert sizes are *correct*, never that space is *used* |
| Every Watch Later row carried a "Saved" badge | A badge that is always right is indistinguishable from a badge that is never informative |
| The watch action row wrapped on a phone, orphaning two buttons onto a second line | `h-overflow` fires on overflow, and wrapping is the opposite of overflowing |
| Failed thumbnails painted the browser's torn-image glyph | The broken-image sweep counted `naturalWidth === 0`, which the sandbox has in abundance, so it was scoped to ignore them |
| A `title=` attribute survived on the screenshot button after the R29 tooltip migration | The migration swept the files it knew about; nothing asserted the absence of the attribute |

Fixes, in the same order: the rail renders beside the frame above `sm`
and overlays it below, with a chrome variant for each; library rows use
the compact 168px row; the badge is suppressed where it is tautological;
the action row scrolls sideways with `shrink-0` children; a failed
thumbnail hides itself and lets the tile's placeholder colour show; the
four surviving native tooltips became `data-tip`.

Seventeen assertions were added. Two of them were worthless when first
written and are worth recording:

- **The blue-pressed-state check passed against its own bug.** It looked
  for `.text-yt-blue` without pressing anything, and the class only
  appears once a thumb is active. Pressing first exposed it. The click
  then had to be aimed again: both rails are always in the DOM, one
  `display:none` for the other breakpoint, and clicking the hidden one
  does nothing.
- **The empty-meta-line check could not fail.** An empty block element is
  already zero-height without a `min-height`, so the DOM could never show
  the defect. It was replaced with a source-level assertion that all
  three layouts guard the line.

N-FAIL #20 reverts all six fixes at once: 8 failures. N-FAIL #21 reverts
the four fixes that #20 could not isolate -- the blue state, `shrink-0`,
the phone panel inset, and one of the three meta guards -- and produces 5
failures, including the two checks that had been passing against their
own bug.

## 13. A malformed stored record took down every page

Finishing the sighting sweep, `/results` rendered this and nothing else:

> **This page didn't load** -- `s.channel_name is not iterable`

Not a layout defect. A crash, on a surface both audits had been passing
for rounds.

`Subscription.channel_name` is declared as a required `string`. The
records come out of `localStorage` through `JSON.parse(raw) as T`, an
unchecked cast, so the type was a promise nothing enforced. One stored
record without a name -- written by an older build, a partial import, or
a changed API shape -- reached `[...s.channel_name]` in the guide and
threw. Because the guide renders on *every* page, the error boundary
replaced the entire app with its fallback, everywhere.

Fixed at all three levels, because any one alone would have left the
next caller exposed:

1. `normalizeSubs()` in `store.ts` coerces every stored subscription at
   the boundary, so the cast now tells the truth. Records with no
   `channel_id` are unusable and dropped; records missing only a name are
   kept.
2. The shared `Avatar` guarded its `letter` but computed its `hue` from
   an unguarded spread of the same value -- it threw on exactly the input
   the guard existed for. Both now read one `safeName`.
3. The guide had hand-rolled its own copy of the avatar, which had
   drifted: no error fallback, no guard. It uses the shared component.

A subscription that is merely missing its name is still a real
subscription, so it renders as "Unnamed channel" / "قناة بلا اسم" rather
than being dropped or left as a blank row.

Two of the new checks were, again, worth nothing as first written:

- **`pageerror` never fires for this crash.** A render throw caught by an
  error boundary is not an uncaught page error, so the listener reported
  a clean run over a fully crashed page. It now also watches `console`
  for the swallowed `TypeError`.
- **The avatar check re-implemented the computation inside the page and
  tested its own copy.** It could not fail. Replaced with source-level
  assertions on `Feed.tsx`, `Sidebar.tsx` and `store.ts`.

N-FAIL #22 restores the crash against the first version of the checks: 8
failures. N-FAIL #23 restores it against the strengthened version: 13,
including the two that had been passing over a crashed page.

## 14. Interactive states, Arabic, and a menu that said the wrong thing

The sighting sweep so far had only covered surfaces at rest. Opening the
controls found five more defects.

| What was wrong | Why no audit saw it |
| --- | --- |
| The Arabic dictionary still called the product "يوتيوب" in three strings the rebrand had changed in English | Both dictionaries were complete and well-formed; nothing compared their *contents* |
| `suggest()` and `browsePage()` had no fixture guard, so search suggestions and infinite scroll rendered nothing in fixture mode | A surface that never renders cannot fail a rendering audit |
| The suggestion panel used `inset-x-0`, stretching it across the submit button and 65px past the pill it drops from | Geometry checks covered the page, not a panel that only exists while typing |
| "Not interested" and "Don't recommend channel" were red, while "Remove from Watch Later" -- the one item that really deletes saved state -- was neutral | The colour was *consistent*, just backwards; no check knew which items are destructive |
| "Add to playlist", "Play next" and "Add to queue" all drew the identical glyph, because `SaveIcon` and `ListPlusIcon` were the same drawing at different coordinates | The icon audit checked for `lucide-*`, stroke widths and caps -- never whether two glyphs were the same picture |

The `danger` flag had no other consumer, so it was removed rather than
left as a token with nothing to mark. Two new glyphs, `PlayNextIcon` and
`QueueIcon`, give the queue actions their own marks, and `SaveIcon` now
delegates to `ListPlusIcon` so the shared meaning has one drawing.

One new check was again worthless as written: **the duplicate-icon sweep
compared `d` strings, and the duplicate that shipped was the same drawing
at slightly different coordinates** -- so it passed over the exact bug it
was written for. It is now paired with a source assertion that `SaveIcon`
delegates instead of redrawing.

N-FAIL #24 restores all five defects: 7 failures. N-FAIL #25 restores the
three that #24 could not isolate -- the redrawn `SaveIcon` and the
stretched panel in both languages: 3 failures.

## Production

Deployed `628ff0b` to production as `dpl_D3Cs97Zf4cM3fHU6NyiMkQtjSTkJ`,
promoted and aliased to `youtubiy.vercel.app`.

Verified live: the home feed and `/results` both render real YouTube data
— real titles, real `i.ytimg.com` thumbnails, live badges, uploads from
hours ago. That matters for one change in particular: adding the fixture
guard to `searchPage()` touched a server function on the real path, and
production search still returns mixed results including the playlist card.

What I could **not** verify on production: anything requiring a DOM. The
sandbox has no network route to the deployed site, and the database relay
I have used before for that is currently paused — it belongs to an
unrelated project, so I did not start it. The guide highlight, the menu
shadow token and the miniplayer hover are verified against the same
commit locally, under the full suite, but not against the live URL.

## Deliverables

| File | What |
|---|---|
| `youtubiy.zip` | The project, no `node_modules` |
| `STATUS.md` | Probe output |
| `SPEC.md` | The spec, every value tagged with provenance |
| `REPORT.md` | This file |
| `reference/shots/*.png` | 48 screenshots, 8 pages × 3 viewports × 2 themes |
| `reference/measured.json` | Every measured value from the final pass |
| `tools/probe-sandbox.mjs` | Re-runnable capability probe |
| `tools/ui-audit.mjs` | Re-runnable Playwright audit, 48 captures + defect pass |
| `tools/route-test.mjs` | Deep links land where the navigation lands, and pages resolve to content |
| `tools/fidelity-test.mjs` | 73 assertions: geometry, motion, glyph style, broken images, control overlap |
| `src/lib/ripple.ts`, `src/lib/tooltip.ts` | Delegated press ripple and drawn tooltips |
| `src/components/TopProgress.tsx` | The navigation progress bar |
| `src/components/yt-icons.tsx` | The icon set, 86 glyphs, hand-authored for this project |
