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
  { path: "/library", name: "library" },
  { path: "/subscriptions", name: "subs" },
  { path: "/shorts", name: "shorts" },
  { path: "/channel/UCX6OQ3DkcsbYNE6H8uQQuVA", name: "channel" },
  { path: "/playlist?list=WL", name: "playlist" },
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
      guideItem: read(q(".yt-guide-item"), [
        "height",
        "border-radius",
        "font-size",
        "font-weight",
        "gap",
      ]),
      chip: read(q(".yt-chip"), [
        "height",
        "border-radius",
        "font-size",
        "font-weight",
        "background-color",
        "padding-left",
      ]),
      chipActive: read(q('.yt-chip[data-selected="true"]'), ["background-color", "color"]),
      pill: read(q(".yt-pill"), ["height", "border-radius", "background-color", "font-size"]),
      grid: gridInfo,
      card: read(card, ["width"]),
      thumb: read(thumb, ["border-radius"]),
      title: read(q(".yt-title"), ["font-size", "line-height", "font-weight", "color"]),
      meta: read(q(".yt-meta"), ["font-size", "line-height", "color"]),
      badge: read(q(".yt-badge-time"), [
        "font-size",
        "font-weight",
        "background-color",
        "border-radius",
      ]),
      searchField: read(
        document.querySelector(
          "header input[type='text'], header input[type='search'], header input",
        ),
        ["height", "background-color", "border-radius", "font-size", "border-top-color"],
      ),
      logoMark: !!q("header svg"),
      brandText: q("header a span, header button span")?.textContent?.trim() ?? null,
    };
  });
}

/**
 * Defects a screenshot would show but a measurement of named selectors
 * would not. Forty-eight captures is too many to eyeball honestly, so the
 * things I was catching by looking are written down as checks instead.
 */
async function findDefects(page) {
  return page.evaluate(() => {
    const out = [];
    const vw = innerWidth;

    // 1. Does the page scroll sideways? Nothing in this layout should.
    const sw = document.documentElement.scrollWidth;
    if (sw > vw + 1) out.push({ kind: "h-overflow", detail: `scrollWidth ${sw} > viewport ${vw}` });

    /*
     * Tailwind v4 emits opacity-modified colours as oklab(), so a regex for
     * rgb() silently returns nothing and the layer is treated as absent —
     * which read as "white text on the thumbnail" for a label that actually
     * sits on a 70% black scrim. Let the engine normalise instead of
     * trying to know every colour syntax.
     */
    const probe = document.createElement("canvas").getContext("2d");
    const parse = (c) => {
      if (!c) return null;
      probe.fillStyle = "rgba(0, 0, 0, 0)";
      probe.fillStyle = c;
      const v = probe.fillStyle;
      if (v.startsWith("#")) {
        const h = v.slice(1);
        const n =
          h.length === 3
            ? h.split("").map((x) => parseInt(x + x, 16))
            : [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
        return { r: n[0], g: n[1], b: n[2], a: 1 };
      }
      const m = v.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const n = m[1].split(",").map((x) => parseFloat(x));
        return { r: n[0], g: n[1], b: n[2], a: n.length > 3 ? n[3] : 1 };
      }
      // Canvas will not take oklab/oklch either, so convert them. This is
      // the whole reason a 70%-black scrim looked like no scrim at all.
      const ok = c.match(/^okl(ab|ch)\(([^)]+)\)/);
      if (!ok) return null;
      const parts = ok[2].split("/");
      const alpha = parts[1] !== undefined ? parseFloat(parts[1]) : 1;
      const nums = parts[0]
        .trim()
        .split(/\s+/)
        .map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x)));
      let [L, A, B] = nums;
      if (ok[1] === "ch") {
        const h = (nums[2] * Math.PI) / 180;
        A = nums[1] * Math.cos(h);
        B = nums[1] * Math.sin(h);
      }
      const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
      const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
      const s_ = L - 0.0894841775 * A - 1.291485548 * B;
      const l3 = l_ ** 3,
        m3 = m_ ** 3,
        s3 = s_ ** 3;
      const lin = [
        4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
        -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
        -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
      ];
      const srgb = lin.map((x) => {
        const y = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(Math.max(x, 0), 1 / 2.4) - 0.055;
        return Math.round(Math.min(1, Math.max(0, y)) * 255);
      });
      return { r: srgb[0], g: srgb[1], b: srgb[2], a: Number.isNaN(alpha) ? 1 : alpha };
    };
    /*
     * Composite the stack rather than hunting for the first "solid enough"
     * layer. A 50%-black scrim is exactly the case a threshold gets wrong:
     * skip it and you blame the thumbnail underneath, accept it and you
     * ignore what is showing through.
     */
    const effectiveBg = (el) => {
      const layers = [];
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const cs = getComputedStyle(n);
        /*
         * A gradient is painted, but working out the colour behind one
         * particular glyph means resolving stops and geometry. Rather than
         * guess and report a contrast number that is not true, say so and
         * let the caller skip: a scrim under overlay text is exactly this
         * case, and inventing a value there produces false accusations.
         */
        if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0.01) {
          layers.push(c);
          if (c.a >= 0.999) break;
        }
      }
      const base = parse(getComputedStyle(document.body).backgroundColor) ?? {
        r: 255,
        g: 255,
        b: 255,
        a: 1,
      };
      let out = layers.length && layers[layers.length - 1].a >= 0.999 ? layers.pop() : base;
      for (let i = layers.length - 1; i >= 0; i--) {
        const c = layers[i];
        out = {
          r: c.r * c.a + out.r * (1 - c.a),
          g: c.g * c.a + out.g * (1 - c.a),
          b: c.b * c.a + out.b * (1 - c.a),
          a: 1,
        };
      }
      return out;
    };
    const lum = (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
    const contrast = (a, b) => {
      const l1 = lum(a),
        l2 = lum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const seen = new Set();
    for (const el of document.querySelectorAll("button, a, h1, h2, h3, span, p, div")) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.opacity === "0" || cs.display === "none") continue;
      // Dev-only instrumentation, never shipped.
      if (el.closest("[data-debug-panel]")) continue;

      // 2. Text the same colour as what is behind it — the white-on-white
      //    class of bug, which is invisible to a selector-based measurement.
      let hidden = false;
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const ncs = getComputedStyle(n);
        if (ncs.visibility === "hidden" || ncs.opacity === "0") {
          hidden = true;
          break;
        }
        if (n.getAttribute("aria-hidden") === "true" || n.hasAttribute("inert")) {
          hidden = true;
          break;
        }
        const nr = n.getBoundingClientRect();
        if (nr.right < 1 || nr.left > vw - 1) {
          hidden = true;
          break;
        }
      }
      if (hidden) continue;

      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (direct) {
        const fg = parse(cs.color);
        const bg = effectiveBg(el);
        if (fg && bg && fg.a > 0.5 && contrast(fg, bg) < 1.6) {
          const key = "invisible:" + el.textContent.trim().slice(0, 30);
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              kind: "invisible-text",
              detail: `"${el.textContent.trim().slice(0, 40)}" ${cs.color} on rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}) ratio ${contrast(fg, bg).toFixed(2)}`,
            });
          }
        }
      }

      // 3. Interactive things hanging off the edge — but only when that is
      //    actually a defect. A chip row is meant to scroll sideways, and a
      //    closed drawer is meant to be parked off-screen; neither is a bug,
      //    and counting them drowns the real ones.
      if ((el.tagName === "BUTTON" || el.tagName === "A") && r.width > 8) {
        let excused = false;
        for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
          const ncs = getComputedStyle(n);
          if (/(auto|scroll)/.test(ncs.overflowX)) {
            excused = true;
            break;
          }
          if (ncs.transform !== "none" && ncs.transform !== "matrix(1, 0, 0, 1, 0, 0)") {
            excused = true;
            break;
          }
          if (n.getAttribute("aria-hidden") === "true" || n.hasAttribute("inert")) {
            excused = true;
            break;
          }
          if (
            ncs.position === "fixed" &&
            (parseFloat(ncs.left) < -10 || ncs.visibility === "hidden")
          ) {
            excused = true;
            break;
          }
        }
        if (!excused && (r.right > vw + 1 || r.left < -1)) {
          const key =
            "clipped:" + (el.getAttribute("aria-label") || el.textContent.trim().slice(0, 24));
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              kind: "clipped-control",
              detail: `${el.tagName} "${(el.getAttribute("aria-label") || el.textContent.trim()).slice(0, 30)}" at x ${Math.round(r.left)}..${Math.round(r.right)}`,
            });
          }
        }
      }
    }

    // 4. In light theme, a large near-black panel is almost always a token
    //    that was missed. Video surfaces are legitimately black, so they are
    //    excluded by name.
    if (document.documentElement.getAttribute("data-theme") === "light") {
      for (const el of document.querySelectorAll("div, section, header, nav, aside, button")) {
        const r = el.getBoundingClientRect();
        if (r.width < 120 || r.height < 60) continue;
        if (el.closest("[data-mirror-player], #persistent-player, .yt-thumb, video, iframe"))
          continue;
        // A 16:9 surface is where video goes, and video sits on black in
        // both themes. Nothing to invert there.
        if (el.matches(".aspect-video, .aspect-video *")) continue;
        // A surface that declares its own theme is opting out on purpose.
        if (el.closest('[data-theme="dark"]')) continue;
        const c = parse(getComputedStyle(el).backgroundColor);
        if (c && c.a > 0.9 && lum(c) < 0.18) {
          const key = "dark:" + el.className.toString().slice(0, 40);
          if (!seen.has(key)) {
            seen.add(key);
            out.push({
              kind: "dark-panel-in-light",
              detail: `${Math.round(r.width)}x${Math.round(r.height)} rgb(${c.r},${c.g},${c.b}) .${el.className.toString().slice(0, 50)}`,
            });
          }
        }
      }
    }
    return out;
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
        results[key].defects = await findDefects(page);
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

let total = 0;
for (const [k, v] of Object.entries(results)) {
  if (!v.defects?.length) continue;
  console.log(`\n${k}`);
  for (const d of v.defects) {
    total++;
    console.log(`  ${d.kind.padEnd(22)} ${d.detail}`);
  }
}
console.log(`\n${total} defect(s)`);
