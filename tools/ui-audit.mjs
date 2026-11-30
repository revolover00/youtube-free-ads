/**
 * UI audit: screenshots plus measured computed values for this project, at
 * the three viewports and both themes the brief names.
 *
 * Playwright is used because the brief asks for it. Its own browser download
 * is blocked in this sandbox, so it drives the Chromium that arrives through
 * npm instead (see STATUS.md).
 *
 *   LD_LIBRARY_PATH=/tmp/allibs/lib node tools/ui-audit.mjs
 *
 * Writes:
 *   reference/shots/<page>-<width>-<theme>.png
 *   reference/measured.json   -- every number, so the comparison against
 *                                SPEC.md can be numeric when the font is
 *                                missing and pixels cannot be trusted.
 */
import { chromium as pwChromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const VIEWPORTS = [
  { w: 1440, h: 900, name: "1440" },
  { w: 768, h: 1024, name: "768" },
  { w: 390, h: 844, name: "390" },
];
const PAGES = [
  { path: "/", name: "home" },
  { path: "/watch?v=dQw4w9WgXcQ", name: "watch" },
  { path: "/results?search_query=lofi", name: "search" },
];
const THEMES = ["dark", "light"];

mkdirSync("reference/shots", { recursive: true });

const exe = await sparticuz.executablePath();
const browser = await pwChromium.launch({
  executablePath: exe,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

/** Everything the spec makes a claim about, read off the live DOM. */
async function measure(page) {
  return page.evaluate(() => {
    const px = (v) => Math.round(parseFloat(v) * 100) / 100;
    const read = (el, props) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const out = { w: px(r.width), h: px(r.height) };
      for (const p of props) out[p] = cs.getPropertyValue(p);
      return out;
    };
    const q = (sel) => document.querySelector(sel);

    const grid = q(".yt-grid");
    let gridInfo = null;
    if (grid) {
      const cs = getComputedStyle(grid);
      const cols = cs.gridTemplateColumns.split(" ").filter(Boolean);
      gridInfo = {
        w: px(grid.getBoundingClientRect().width),
        columns: cols.length,
        columnWidth: cols[0] ?? null,
        columnGap: cs.columnGap,
        rowGap: cs.rowGap,
      };
    }

    const card = q(".yt-grid > *");
    const thumb = card?.querySelector("img, .yt-thumb, [class*='aspect']");

    return {
      theme: document.documentElement.getAttribute("data-theme"),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
      bodyFont: getComputedStyle(document.body).fontFamily,
      bodySize: getComputedStyle(document.body).fontSize,
      bodyLine: getComputedStyle(document.body).lineHeight,
      header: read(q("header"), ["background-color", "height", "position", "z-index"]),
      sidebar: read(q("nav"), ["width", "background-color", "position"]),
      guideItem: read(q(".yt-guide-item"), ["height", "border-radius", "font-size", "font-weight", "gap"]),
      chip: read(q(".yt-chip"), ["height", "border-radius", "font-size", "font-weight", "background-color", "padding-left"]),
      chipActive: read(q('.yt-chip[data-selected="true"]'), ["background-color", "color"]),
      pill: read(q(".yt-pill"), ["height", "border-radius", "background-color", "font-size"]),
      grid: gridInfo,
      card: read(card, ["width"]),
      thumb: read(thumb, ["border-radius"]),
      title: read(q(".yt-title"), ["font-size", "line-height", "font-weight", "color"]),
      meta: read(q(".yt-meta"), ["font-size", "line-height", "color"]),
      badge: read(q(".yt-badge-time"), ["font-size", "font-weight", "background-color", "border-radius"]),
      searchField: read(
        document.querySelector("header input[type='text'], header input[type='search'], header input"),
        ["height", "background-color", "border-radius", "font-size", "border-top-color"],
      ),
      logoMark: !!q("header svg"),
      brandText: q("header a span, header button span")?.textContent?.trim() ?? null,
    };
  });
}

const results = {};
for (const theme of THEMES) {
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.w, height: vp.h },
      deviceScaleFactor: 1,
      colorScheme: theme,
    });
    // Pin the theme explicitly so "device" ambiguity cannot leak in.
    await ctx.addInitScript((t) => localStorage.setItem("yt:theme", t), theme);
    const page = await ctx.newPage();
    // The debug widget is DEV-only and would otherwise sit on top of the
    // bottom-right corner of every screenshot.
    await page.addInitScript(() => {
      const hide = document.createElement("style");
      hide.textContent =
        "[data-debug-panel],[aria-label*='Debug'],[title*='Debug']{display:none!important}";
      addEventListener("DOMContentLoaded", () => document.head.appendChild(hide));
    });
    for (const p of PAGES) {
      const key = `${p.name}-${vp.name}-${theme}`;
      try {
        await page.goto(BASE + p.path, { waitUntil: "networkidle", timeout: 45000 });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `reference/shots/${key}.png`, fullPage: false });
        results[key] = await measure(page);
      } catch (e) {
        results[key] = { error: String(e.message).split("\n")[0].slice(0, 140) };
      }
    }
    await ctx.close();
  }
}

await browser.close();
writeFileSync("reference/measured.json", JSON.stringify(results, null, 2));
const bad = Object.entries(results).filter(([, v]) => v.error);
console.log(`captured ${Object.keys(results).length - bad.length}/${Object.keys(results).length}`);
for (const [k, v] of bad) console.log("  FAILED", k, v.error);
