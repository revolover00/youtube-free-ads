/**
 * Asserts the interface against the locked values in SPEC.md.
 *
 * The audit proves nothing is broken -- no invisible text, no overflow.
 * This proves the thing is still the *same shape* it was specified to be:
 * control heights, radii, type ramp, icon drawing style, and the motion
 * rules. Those are exactly the details that drifted twice already, both
 * times on surfaces that happened not to be rendering at the time.
 *
 *   LD_LIBRARY_PATH=/tmp/allibs/lib node tools/fidelity-test.mjs
 */
import { chromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
let pass = 0,
  fail = 0;

function check(what, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) console.log(`       expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
}

function near(what, got, want, tol = 1) {
  const ok = typeof got === "number" && Math.abs(got - want) <= tol;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) console.log(`       expected ~${want} (±${tol}), got ${JSON.stringify(got)}`);
}

const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

async function open(path, width = 1440) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(3000);
  return page;
}

/* ------------------------------------------------------------- chrome */

console.log("\ncontrol geometry holds its spec");
let page = await open("/");

const masthead = await page.evaluate(() => {
  const h = document.querySelector("header");
  const r = h.getBoundingClientRect();
  return { h: Math.round(r.height), pos: getComputedStyle(h).position };
});
near("masthead is 56px tall", masthead.h, 56, 0.6);
check("masthead is fixed", masthead.pos, "fixed");

const guide = await page.evaluate(() => {
  const it = document.querySelector(".yt-guide-item");
  const cs = getComputedStyle(it);
  return {
    h: Math.round(it.getBoundingClientRect().height),
    r: parseFloat(cs.borderRadius),
    fs: parseFloat(cs.fontSize),
  };
});
near("guide row is 40px tall", guide.h, 40, 0.6);
near("guide row radius is 10px", guide.r, 10, 0.6);
near("guide row type is 14px", guide.fs, 14, 0.6);

const chip = await page.evaluate(() => {
  const c = document.querySelector(".yt-chip");
  const cs = getComputedStyle(c);
  return {
    h: Math.round(c.getBoundingClientRect().height),
    r: parseFloat(cs.borderRadius),
    fs: parseFloat(cs.fontSize),
    fw: cs.fontWeight,
  };
});
near("chip is 32px tall", chip.h, 32, 0.6);
near("chip radius is 8px", chip.r, 8, 0.6);
near("chip type is 14px", chip.fs, 14, 0.6);
check("chip weight is 500", chip.fw, "500");

const thumb = await page.evaluate(() => {
  const t = document.querySelector(".yt-thumb");
  return parseFloat(getComputedStyle(t).borderRadius);
});
near("thumbnail radius is 12px", thumb, 12, 0.6);

/* -------------------------------------------------------------- motion */

console.log("\nmotion follows the reference, not a theme");
const motion = await page.evaluate(() => {
  // A thumbnail must not zoom, and a card must not lift. The only hover
  // affordance in the reference is a background change.
  const offenders = [];
  for (const el of document.querySelectorAll(".yt-thumb img, .yt-thumb, article")) {
    const cs = getComputedStyle(el);
    // `transition-property: all` with a 0s duration is the global default
    // here and animates nothing. What matters is whether a transform
    // transition would actually run, so pair each property with its own
    // duration rather than reading the property list alone.
    const props = cs.transitionProperty.split(",").map((x) => x.trim());
    const durs = cs.transitionDuration.split(",").map((x) => parseFloat(x) || 0);
    const live = props.some(
      (prop, i) => /^(transform|all)$/.test(prop) && (durs[i] ?? durs[0] ?? 0) > 0,
    );
    if (live || cs.transform !== "none") {
      offenders.push(`${el.tagName.toLowerCase()}.${el.className.toString().slice(0, 28)}`);
    }
  }
  return offenders.slice(0, 5);
});
check("nothing in a card transitions transform", motion, []);

const guideMotion = await page.evaluate(() => {
  const cs = getComputedStyle(document.querySelector(".yt-guide-item"));
  return { prop: cs.transitionProperty, dur: cs.transitionDuration };
});
check("guide row transitions background only", guideMotion.prop, "background-color");
check("guide row transition is 0.1s", guideMotion.dur, "0.1s");

// Every circular icon button that reacts to hover should settle at the
// same speed. The masthead mixed Tailwind's 0.15s default with 0.1s and
// with nothing at all, so it lit up at three different rates. Controls
// that deliberately do not react (the account avatar) are not a
// violation, so the rule is about the speeds that do exist, not about
// forcing a transition onto everything round.
const iconBtns = await page.evaluate(() => {
  const shapes = new Set();
  let count = 0;
  for (const b of document.querySelectorAll("header button")) {
    const cs = getComputedStyle(b);
    const r = b.getBoundingClientRect();
    const round = parseFloat(cs.borderRadius) >= r.width / 2 && r.width > 0;
    const square = Math.abs(r.width - r.height) < 1.5;
    if (!round || !square || r.width < 32 || r.width > 48) continue;
    count++;
    const dur = cs.transitionDuration.split(",").map((x) => parseFloat(x) || 0);
    const slowest = Math.max(...dur);
    if (slowest > 0) shapes.add(`${slowest}s`);
  }
  return { count, shapes: [...shapes].sort() };
});
check(`the masthead's ${iconBtns.count} round buttons animate at one speed`, iconBtns.shapes, [
  "0.1s",
]);

/* --------------------------------------------------------------- icons */

console.log("\nglyphs are drawn in the reference's style, not a rounded outline set");
const icons = await page.evaluate(() => {
  const chrome = [
    ...document.querySelectorAll("header svg, .yt-guide-item svg, .yt-mini-item svg"),
  ];
  let rounded = 0,
    heavy = 0;
  const names = new Set();
  for (const s of chrome) {
    const cls = (s.getAttribute("class") || "").toString();
    if (/lucide/.test(cls)) names.add(cls.split(" ").find((c) => c.startsWith("lucide-")) ?? cls);
    if (s.getAttribute("stroke-linecap") === "round") rounded++;
    if (parseFloat(s.getAttribute("stroke-width") ?? "0") >= 2) heavy++;
  }
  return { total: chrome.length, rounded, heavy, lucide: [...names].slice(0, 6) };
});
check("no rounded-cap glyphs in the chrome", icons.rounded, 0);
check("no 2px-stroke glyphs in the chrome", icons.heavy, 0);
check("no stock outline-set glyphs left in the chrome", icons.lucide, []);
await page.close();

/* --------------------------------------------------------- watch page */

console.log("\nthe watch action row matches the reference");
page = await open("/watch?v=dQw4w9WgXcQ");

const title = await page.evaluate(() => {
  const h = [...document.querySelectorAll("h1")].find((x) => x.textContent.trim().length > 8);
  const cs = getComputedStyle(h);
  return { fs: parseFloat(cs.fontSize), lh: parseFloat(cs.lineHeight), fw: cs.fontWeight };
});
near("video title is 20px", title.fs, 20, 0.6);
near("video title line-height is 28px", title.lh, 28, 1);
check("video title weight is 700", title.fw, "700");

const pill = await page.evaluate(() => {
  const p = document.querySelector(".yt-pill");
  const cs = getComputedStyle(p);
  return { h: Math.round(p.getBoundingClientRect().height), r: parseFloat(cs.borderRadius) };
});
near("action pill is 36px tall", pill.h, 36, 0.6);
near("action pill radius is 18px", pill.r, 18, 0.6);

const like = await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find(
    (b) => b.getAttribute("aria-pressed") !== null && b.querySelector("svg"),
  );
  if (!btn) return { found: false };
  const svg = btn.querySelector("svg");
  return {
    found: true,
    pressable: btn.getAttribute("aria-pressed") !== null,
    // Unpressed the thumb is an outline; pressed it fills. The reference
    // never recolours the control to signal the press.
    fill: svg.getAttribute("fill"),
    h: Math.round(btn.getBoundingClientRect().height),
  };
});
check("the like control reports its pressed state", like.pressable, true);
check("the resting thumb is an outline", like.fill, "none");
near("the like control is 36px tall", like.h, 36, 1);

const pressed = await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find(
    (b) => b.getAttribute("aria-pressed") === "false" && b.querySelector("svg"),
  );
  if (!btn) return "no like button";
  btn.click();
  // React has to re-render before the attributes reflect the press.
  return new Promise((done) =>
    setTimeout(
      () =>
        done({
          fill: btn.querySelector("svg").getAttribute("fill"),
          pressed: btn.getAttribute("aria-pressed"),
        }),
      350,
    ),
  );
});
check("pressing fills the thumb", pressed.fill, "currentColor");
check("pressing flips the pressed state", pressed.pressed, "true");

await page.close();

/* ------------------------------------------------- every other surface */

// The chrome was converted first, so the easy win is to declare victory
// there. These are the surfaces that previously scored a clean audit
// while rendering the wrong thing, so sweep the whole document on each.
console.log("\nno stock glyphs survive anywhere in the product");
for (const [label, path] of [
  ["home", "/"],
  ["watch", "/watch?v=dQw4w9WgXcQ"],
  ["results", "/results?search_query=lofi"],
  ["library", "/library"],
  ["subscriptions", "/subscriptions"],
  ["shorts", "/shorts"],
  ["channel", "/channel/UCX6OQ3DkcsbYNE6H8uQQuVA"],
  ["playlist", "/playlist?list=WL"],
]) {
  const p2 = await open(path);
  const found = await p2.evaluate(() => {
    const bad = new Set();
    for (const s of document.querySelectorAll("svg")) {
      const cls = (s.getAttribute("class") || "").toString();
      const hit = cls.split(/\s+/).find((c) => c.startsWith("lucide-"));
      if (hit) bad.add(hit);
      else if (/\blucide\b/.test(cls)) bad.add(cls);
      if (s.getAttribute("stroke-linecap") === "round") bad.add("round-cap");
      if (parseFloat(s.getAttribute("stroke-width") ?? "0") >= 2) bad.add("2px-stroke");
    }
    return [...bad].slice(0, 8);
  });
  check(`${label} draws every glyph in the house style`, found, []);

  // A broken <img> paints the browser's own placeholder glyph, which is
  // both not our icon set and a lie about what the page contains. The
  // audit scored these pages clean for weeks with 57 of them on screen.
  const imgs = await p2.evaluate(() => {
    const all = [...document.querySelectorAll("img")];
    const broken = all.filter((i) => i.complete && i.naturalWidth === 0);
    return {
      broken: broken.length,
      srcs: [...new Set(broken.map((i) => (i.currentSrc || i.src || "(empty)").slice(0, 60)))],
    };
  });
  check(`${label} has no broken images (${imgs.srcs.join(" ")})`.trim(), imgs.broken, 0);
  await p2.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
