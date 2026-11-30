# STATUS — sandbox capability probe

Run: `LD_LIBRARY_PATH=/tmp/allibs/lib node tools/probe-sandbox.mjs`
Date: 2026-11-10. Every line below is tool output from that script, not an
assumption. Re-run it to reproduce.

## 1. Network

| Target | Result | DNS | Note |
|---|---|---|---|
| `https://www.youtube.com/` | **UNREACHABLE** | resolves | reference site — home / watch / search |
| `https://www.youtube-nocookie.com/` | **UNREACHABLE** | resolves | embed domain |
| `https://i.ytimg.com/` | **UNREACHABLE** | resolves | thumbnails, storyboards |
| `https://fonts.googleapis.com/` | **UNREACHABLE** | resolves | Roboto |
| `https://www.googleapis.com/youtube/v3/` | **UNREACHABLE** | resolves | Data API v3 |
| `https://registry.npmjs.org/` | HTTP 200 | resolves | control — proves the probe works |
| `https://github.com/` | HTTP 200 | resolves | control |

**Diagnosis.** DNS answers for every host, so this is not a DNS filter. The
TLS handshake is killed by the egress proxy: `curl` reports
`OpenSSL SSL_connect: SSL_ERROR_SYSCALL`, Chromium reports
`net::ERR_CONNECTION_CLOSED`. The sandbox has an allowlist — github, the npm
registry, PyPI — and everything else is dropped at the network edge.

This is the sandbox's own policy, not YouTube's bot protection. Nothing here
tries to work around it: no proxy, no tunnel, no captcha solving. Per the
brief's hard rule, the site simply cannot be reached and this document is the
"say so".

## 2. Headless browser

| Capability | Result | Detail |
|---|---|---|
| Chromium binary | **OK** | `/tmp/chromium`, 209 MB, delivered through npm (`@sparticuz/chromium`), brotli-extracted at probe time |
| `puppeteer-core` | **OK** | HeadlessChrome/153.0.8010.0 |
| `playwright-core` (npm package) | **INSTALLED** | 1.65.1 — the registry is on the allowlist |
| **`playwright-core` driving that binary** | **OK** | Chromium 153.0.8010.0 |
| Browser navigating to the reference | **UNREACHABLE** | `page.goto: net::ERR_CONNECTION_CLOSED at https://www.youtube.com/` |
| Screenshot written to disk | **OK** | `reference/probe/selftest.png` |

**Playwright is available**, with one caveat worth recording because an
earlier pass through this repo concluded the opposite. The full `playwright`
package downloads its browsers from `cdn.playwright.dev`, which is *not* on
the allowlist, so `npx playwright install` fails. But `playwright-core` is a
pure npm package, and it will happily drive a Chromium that arrived some
other way. Pointing it at the `@sparticuz/chromium` binary gives a complete,
scriptable Playwright — which is what the verify loop in this project uses.

The browser is subject to the same egress policy as `curl`, so it can
screenshot and measure **this project**, and nothing on youtube.com.

## 3. Images

| Capability | Result |
|---|---|
| Write a PNG from the browser | **OK** |
| Read an image back and actually see it | **OK** — verified by viewing a retrieved reference image and describing its contents |

So the verify loop can be visual, not only numeric. It is run against this
project's own pages, screenshotted locally at each target viewport.

## 4. Consequences for the brief

| The brief asks for | What is possible here |
|---|---|
| Probe sandbox, record results | Done — this file. |
| Study youtube.com live, screenshot it, read its computed styles | **Not possible.** The host is unreachable from both `curl` and Chromium. No measurement of the live site exists in `SPEC.md`; every number there carries its provenance. |
| Screenshots attached to the request | **None were attached.** The workspace contained no image, PDF or archive at the start of this task (`find` over the workspace, `/tmp`, and the home directory returned nothing). The fallback the brief names is therefore also empty. |
| Rebuild from the spec | Possible and done. |
| Verify loop at 1440 / 768 / 390 | Possible and done, against this project's own build. |
| Roboto from Google Fonts | Wired as a stylesheet link for real users. In this sandbox the font cannot be fetched, so local screenshots render a fallback face; type is therefore verified **numerically** (size, weight, line-height, letter-spacing) rather than by eye. |
| Data API v3 via env var | Wired and read from `VITE_YOUTUBE_API_KEY`. Cannot be exercised here — `googleapis.com` is unreachable and no key is present. The fixture path is what runs locally. |

## 5. Where SPEC.md's numbers come from

Since the live reference cannot be opened, `SPEC.md` labels every value with
one of three provenances, and never presents an estimate as a measurement:

- **[locked]** — already measured and frozen in this project's fidelity
  contract during earlier work, and asserted by the existing test suite.
  These are measurements, taken when they were takeable.
- **[ref]** — corroborated against public reference screenshots retrieved
  through image search and viewed directly, or against public documentation.
  Good for layout structure and behaviour; too coarse for sub-pixel values.
- **[judgement]** — design knowledge, no live measurement behind it. Flagged
  so it can be corrected the moment anyone with network access checks it.
