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

const { readFile } = await import("node:fs/promises");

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

/**
 * Click something that may legitimately be missing when the product is
 * broken. An unguarded `page.click` throws on a missing selector, and a
 * thrown error aborts the whole suite -- which has twice made a run with
 * real failures look like a run that merely stopped.
 */
async function tryClick(pageRef, selector) {
  const el = await pageRef.$(selector);
  if (!el) return false;
  await el.click();
  return true;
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

/* -------------------------------------------------- controls collide */

// Two controls drawn on top of each other is not an overflow, is not
// invisible text and is not a clipped control, so the audit scored it
// clean at every viewport. It is still two buttons in the same place.
// This caught a duplicated search button at 768 and, underneath it, a
// search form that refused to shrink and overlapped the Create button.
console.log("\nno two controls occupy the same space");
for (const w of [1440, 768, 390]) {
  const p5 = await open("/", w);
  const clash = await p5.evaluate(() => {
    const boxes = [];
    for (const el of document.querySelectorAll("header button, header a")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      boxes.push({
        label: (el.getAttribute("aria-label") || el.textContent.trim() || "?").slice(0, 16),
        l: r.left,
        r: r.right,
        t: r.top,
        b: r.bottom,
      });
    }
    const hits = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const c = boxes[j];
        // A nested control (a button inside a link) legitimately sits
        // inside its parent; only flag siblings that genuinely straddle.
        const dx = Math.min(a.r, c.r) - Math.max(a.l, c.l);
        const dy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
        const contained = (a.l >= c.l && a.r <= c.r) || (c.l >= a.l && c.r <= a.r);
        if (dx > 2 && dy > 2 && !contained) hits.push(`${a.label}/${c.label} ${Math.round(dx)}px`);
      }
    }
    return hits;
  });
  check(`at ${w} no masthead controls overlap`, clash, []);
  await p5.close();
}

/* ------------------------------------------------------------ motion */

console.log("\nthe interface answers a press the way the reference does");
page = await open("/");

// The ripple. Every shared control should answer a press with a circle
// that grows from the point of contact and is clipped to the control's
// own shape -- that clipping is what makes a round button ripple round
// and a pill ripple pill-shaped without per-control code.
for (const sel of [".yt-icon-btn", ".yt-chip", ".yt-guide-item"]) {
  const r = await page.evaluate((s2) => {
    const el = document.querySelector(s2);
    if (!el) return { missing: true };
    const box = el.getBoundingClientRect();
    el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      }),
    );
    const rip = el.querySelector(".yt-ripple");
    const host = getComputedStyle(el);
    return {
      rippled: !!rip,
      anim: rip ? getComputedStyle(rip).animationName : null,
      clipped: host.overflow === "hidden" && host.position === "relative",
    };
  }, sel);
  check(`${sel} ripples on press`, r.rippled, true);
  check(`${sel} clips its ripple to its own shape`, r.clipped, true);
}

// A ripple that outlives its animation piles up invisible nodes.
await page.waitForTimeout(1200);
const leftover = await page.evaluate(() => document.querySelectorAll(".yt-ripple").length);
check("ripples remove themselves when finished", leftover, 0);

// Tooltips. The reference draws its own under the control; the OS one is
// the wrong typeface in the wrong place after a delay we do not control.
const nativeTitles = await page.evaluate(
  () => document.querySelectorAll("header button[title]").length,
);
check("no OS tooltips left on masthead buttons", nativeTitles, 0);

await page.hover("[data-tip]");
await page.waitForTimeout(600);
const tip = await page.evaluate(() => {
  const t = document.querySelector(".yt-tip");
  if (!t) return { shown: false };
  const box = t.getBoundingClientRect();
  const host = document.querySelector("[data-tip]").getBoundingClientRect();
  return {
    shown: true,
    below: box.top >= host.bottom,
    inViewport: box.left >= 0 && box.right <= window.innerWidth,
    size: getComputedStyle(t).fontSize,
  };
});
check("hovering a control shows a drawn tooltip", tip.shown, true);
check("the tooltip sits under its control", tip.below, true);
check("the tooltip stays inside the viewport", tip.inViewport, true);
check("the tooltip is 12px", tip.size, "12px");

await page.mouse.move(700, 600);
await page.waitForTimeout(300);
const tipGone = await page.evaluate(() => !document.querySelector(".yt-tip"));
check("the tooltip leaves with the pointer", tipGone, true);
await page.close();

/* ------------------------------------------------- chip row overflow */

console.log("\nan overflowing chip row offers a way to reach the rest");
for (const [w, shouldOverflow] of [
  [1440, false],
  [768, true],
]) {
  const p3 = await open("/", w);
  const before = await p3.evaluate(() => {
    const rail = document.querySelector(".yt-chip")?.parentElement;
    return {
      overflows: rail.scrollWidth > rail.clientWidth + 1,
      start: !!document.querySelector(".yt-chip-fade-start"),
      end: !!document.querySelector(".yt-chip-fade-end"),
    };
  });
  check(
    `at ${w} the row ${shouldOverflow ? "overflows" : "fits"}`,
    before.overflows,
    shouldOverflow,
  );
  // An arrow pointing back is wrong before anything has scrolled.
  check(`at ${w} there is no arrow pointing back yet`, before.start, false);
  check(`at ${w} the forward arrow matches the overflow`, before.end, shouldOverflow);

  if (shouldOverflow && before.end) {
    await tryClick(p3, ".yt-chip-fade-end button");
    await p3.waitForTimeout(800);
    const after = await p3.evaluate(() => {
      const rail = document.querySelector(".yt-chip")?.parentElement;
      return {
        moved: Math.abs(rail.scrollLeft) > 20,
        back: !!document.querySelector(".yt-chip-fade-start"),
      };
    });
    check(`at ${w} the arrow scrolls the row`, after.moved, true);
    check(`at ${w} the arrow back appears once scrolled`, after.back, true);
  } else if (shouldOverflow) {
    check(`at ${w} the arrow scrolls the row`, "no arrow to click", true);
    check(`at ${w} the arrow back appears once scrolled`, "no arrow to click", true);
  }
  await p3.close();
}

/* ------------------------------------------------- navigation progress */

console.log("\na slow page says so");
{
  const p4 = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await p4.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  // Hold the data back, or the fixture answers before anything can be seen.
  await p4.route("**/_serverFn/**", async (r) => {
    await new Promise((d) => setTimeout(d, 2500));
    await r.continue();
  });
  await p4.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 45000 });
  await p4.waitForTimeout(1500);
  const bar = await p4.evaluate(() => {
    const el = document.querySelector(".yt-topbar");
    if (!el) return { shown: false };
    const box = el.getBoundingClientRect();
    return {
      shown: true,
      atTop: box.top === 0,
      thin: box.height <= 4,
      partial: box.width > 0 && box.width < window.innerWidth,
    };
  });
  check("a loading page shows the progress bar", bar.shown, true);
  check("the bar is at the top of the window", bar.atTop, true);
  check("the bar is a hairline", bar.thin, true);
  check("the bar stops short of the end while still loading", bar.partial, true);

  await p4.waitForTimeout(5000);
  const done = await p4.evaluate(() => ({
    bar: !!document.querySelector(".yt-topbar"),
    cards: document.querySelectorAll(".yt-grid article").length,
  }));
  check("the bar leaves when the content lands", done.bar, false);
  check("the content actually landed", done.cards > 0, true);
  await p4.close();
}

/* ------------------------------------------- actions on the thumbnail */

console.log("\na card offers its actions without being opened");
page = await open("/");
const atRest = await page.evaluate(() => {
  const a = document.querySelector('[data-thumb-action="later"]');
  return { exists: !!a, opacity: a ? getComputedStyle(a.parentElement).opacity : null };
});
check("the thumbnail actions exist", atRest.exists, true);
check("they are hidden until hover", atRest.opacity, "0");

await page.hover(".yt-grid article .yt-thumb");
await page.waitForTimeout(400);
const onHover = await page.evaluate(() => {
  const a = document.querySelector('[data-thumb-action="later"]');
  const q = document.querySelector('[data-thumb-action="queue"]');
  const wrap = a?.parentElement;
  const card = a?.closest("article").getBoundingClientRect();
  const box = a?.getBoundingClientRect();
  return {
    opacity: wrap ? getComputedStyle(wrap).opacity : null,
    both: !!a && !!q,
    corner: box ? box.top - card.top < 20 && card.right - box.right < 20 : false,
    reachable: wrap ? getComputedStyle(wrap).pointerEvents !== "none" : false,
  };
});
check("hovering reveals them", onHover.opacity, "1");
check("both actions are offered", onHover.both, true);
check("they sit in the thumbnail's top corner", onHover.corner, true);
check("they can actually be clicked", onHover.reachable, true);

// The whole card is a link to the video. An action on top of it must act,
// not navigate.
const before = page.url();
const clicked = await tryClick(page, '[data-thumb-action="queue"]');
check("the queue action is there to click", clicked, true);
await page.waitForTimeout(800);
const queued = await page.evaluate(
  () => JSON.parse(localStorage.getItem("yt.queue") || "{}").queue?.length ?? 0,
);
check("queueing does not open the video", page.url(), before);
check("queueing actually queues it", queued, 1);

// A hover-only control is unreachable without a pointer, so it must not
// be the only route to the action.
const inMenu = await page.evaluate(() => {
  const btn = document.querySelector("article [aria-haspopup], article button[aria-label*='More']");
  btn?.click();
  return new Promise((done) =>
    setTimeout(() => done(/watch later|queue/i.test(document.body.innerText)), 300),
  );
});
check("the same actions remain in the overflow menu", inMenu, true);
await page.close();

/* ---------------------------------------------------- library, filled */

// Every one of these is a label the guide navigates with. The page maps
// the label onto an internal key, and two English labels had drifted out
// of step with i18n -- producing a correct heading with no content and
// no empty state. Nothing in the suite looked at a filled library.
console.log("\nevery library shelf resolves its own label");
const SEED = () => {
  localStorage.setItem("yt:theme", "dark");
  const ids = ["fixture0", "fixture1", "fixture2", "fixture3", "fixture4", "fixture5"];
  const meta = {};
  ids.forEach((id, i) => {
    meta[id] = { title: `Saved video ${i}`, thumbnail: "", uploaderName: "Channel", duration: 900 };
  });
  localStorage.setItem("yt.meta", JSON.stringify(meta));
  localStorage.setItem("yt.later", JSON.stringify(ids));
  localStorage.setItem("yt.liked", JSON.stringify(ids.slice(0, 4)));
  localStorage.setItem(
    "yt.history",
    JSON.stringify(ids.slice(0, 5).map((id) => ({ video_id: id }))),
  );
};

for (const [label, want] of [
  ["Watch Later", 6],
  ["Liked videos", 4],
  ["History", 5],
]) {
  const p6 = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await p6.addInitScript(SEED);
  await p6.goto(`${BASE}/library?k=${encodeURIComponent(label)}`, {
    waitUntil: "networkidle",
    timeout: 45000,
  });
  await p6.waitForTimeout(3500);
  const got = await p6.evaluate(() => ({
    rows: document.querySelectorAll("article").length,
    // A page with neither rows nor an empty state is just blank, which is
    // the symptom the label drift produced.
    blank:
      document.querySelectorAll("article").length === 0 &&
      !/nothing here|haven't|no content/i.test(document.body.innerText),
    justNow: /just now|الآن/i.test(document.body.innerText),
  }));
  check(`${label} lists its ${want} saved videos`, got.rows, want);
  check(`${label} is never blank`, got.blank, false);
  // The local cache keeps title, channel and duration but no upload date.
  check(`${label} does not caption undated videos "Just now"`, got.justNow, false);
  await p6.close();
}

/* ------------------------------------- the guide items actually arrive */

// Navigating straight to /library?k=... is not how anyone uses the app,
// and testing only that URL hid a real bug: clicking "Liked videos" or
// "Your videos" in the sidebar landed on the home feed, because the
// label from i18n was compared exactly against a hand-written key list.
// Click what the user clicks.
console.log("\nevery guide item arrives where it says");
const p7 = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await p7.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
for (const label of ["History", "Playlists", "Your videos", "Watch Later", "Liked videos"]) {
  await p7.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
  await p7.waitForTimeout(1500);
  let hit = null;
  for (const item of await p7.$$(".yt-guide-item")) {
    if ((await item.textContent()).trim() === label) {
      hit = item;
      break;
    }
  }
  if (!hit) {
    check(`the guide offers "${label}"`, "missing", "present");
    continue;
  }
  await hit.click();
  await p7.waitForTimeout(1800);
  const landed = await p7.evaluate(() => ({
    path: location.pathname,
    heading: document.querySelector("h1,h2")?.textContent?.trim() ?? "",
  }));
  check(`"${label}" opens its own page`, landed.path, "/library");
  check(`"${label}" shows its own heading`, landed.heading.toLowerCase(), label.toLowerCase());
}
await p7.close();

/* ------------------------------------------ the guide tells the truth */

// `activeNav` is set by the click handlers, but a deep link or a reload
// runs no click handler -- it runs the URL->state effect, where four
// branches never touched the highlight. Home stayed lit on search, watch,
// channel and playlist.
console.log("\nthe guide highlight matches the page");
const NAV = [
  ["/", "Home"],
  ["/shorts", "Shorts"],
  ["/subscriptions", "Subscriptions"],
  ["/library?k=Watch+Later", "Watch Later"],
  ["/results?search_query=lofi", ""],
  ["/watch?v=fixture0", ""],
  ["/channel/UCfixture1", ""],
  ["/playlist?list=PLfixture1", ""],
];
const p8 = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await p8.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
for (const [route, want] of NAV) {
  await p8.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 45000 });
  await p8.waitForTimeout(2200);
  const active = await p8.evaluate(() => {
    const lit = [...document.querySelectorAll(".yt-guide-item")].filter((e) => {
      const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g);
      return m && m[3] !== "0" && !(m[0] === "0" && m[1] === "0" && m[2] === "0" && !m[3]);
    });
    // The mini guide and the drawer both render the same item.
    return [...new Set(lit.map((e) => e.textContent.trim()))].join("|");
  });
  check(want ? `${route} lights "${want}"` : `${route} lights nothing`, active, want);
}
await p8.close();

/* --------------------------------------------- search actually renders */

// searchPage() was the last server function with no fixture guard, so
// under fixture both /results and /subscriptions rendered zero items and
// every audit of them was inspecting an empty page.
console.log("\nsearch returns all three kinds of result");
const p9 = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
await p9.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
await p9.goto(`${BASE}/results?search_query=lofi`, { waitUntil: "networkidle", timeout: 45000 });
await p9.waitForTimeout(3500);
const sr = await p9.evaluate(() => {
  const imgs = [...document.querySelectorAll("img")];
  const t = document.body.innerText;
  return {
    cards: document.querySelectorAll("article").length,
    broken: imgs.filter((i) => i.complete && i.naturalWidth === 0).length,
    channel: /subscribers/i.test(t),
    playlist: /\b42\b/.test(t),
  };
});
check("search lists videos", sr.cards > 10, true);
check("search shows a channel card", sr.channel, true);
check("search shows a playlist card", sr.playlist, true);
check("no search thumbnail is broken", sr.broken, 0);
await p9.close();

/* ------------------------------------- one shadow, and it follows theme */

// --yt-menu-shadow existed in all three palettes with zero consumers:
// sixteen surfaces inlined the dark value and nine stacked a second
// shadow on top, so light theme never got its lighter shadow.
console.log("\nmenu shadow comes from the token");
for (const [theme, want] of [
  ["dark", "rgba(0, 0, 0, 0.5)"],
  ["light", "rgba(0, 0, 0, 0.2)"],
]) {
  const pA = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: theme });
  await pA.addInitScript((t) => localStorage.setItem("yt:theme", t), theme);
  await pA.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
  await pA.waitForTimeout(2500);
  const got = await pA.evaluate(() => {
    const d = document.createElement("div");
    d.className = "yt-menu-shadow";
    document.body.appendChild(d);
    const v = getComputedStyle(d).boxShadow;
    d.remove();
    return v;
  });
  check(`${theme} menu shadow uses the token`, got.startsWith(want), true);
  // Count the layers on the class itself, not just on whatever happens to
  // be rendered: a menu that is closed cannot show a stacked shadow, so
  // the sweep below would miss stacking reintroduced at the source.
  check(`${theme} menu shadow is a single layer`, (got.match(/rgba?\(/g) || []).length, 1);
  // Frosted glass is out of the contract, and so is a second stacked shadow.
  const bad = await pA.evaluate(
    () =>
      [...document.querySelectorAll("*")]
        // The debug panel is dev-only (App.tsx gates it behind
        // import.meta.env.DEV) and ui-audit already excludes it. The
        // contract governs what ships, not the tooling.
        .filter((e) => !e.closest("[data-debug-panel]"))
        .filter((e) => {
          const cs = getComputedStyle(e);
          return (
            (cs.backdropFilter && cs.backdropFilter !== "none") ||
            (cs.boxShadow.match(/rgba?\(/g) || []).length > 1
          );
        }).length,
  );
  check(`${theme} has no frosted glass or stacked shadow`, bad, 0);
  await pA.close();
}

/* ------------------------------------------------- miniplayer, hovered */

// The miniplayer's title and buttons used hover:text-white on a themed
// surface. In light theme that is white on #f2f2f2 -- the text vanishes
// under the cursor, which no screenshot audit would ever catch.
console.log("\nthe miniplayer survives a cursor in light theme");
const pB = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
await pB.addInitScript(() => localStorage.setItem("yt:theme", "light"));
await pB.goto(`${BASE}/watch?v=fixture0`, { waitUntil: "networkidle", timeout: 45000 });
await pB.waitForTimeout(3000);
await pB.evaluate(() => {
  [...document.querySelectorAll(".yt-guide-item")]
    .find((e) => e.textContent.trim() === "Home")
    ?.click();
});
await pB.waitForTimeout(2500);
const miniTitle = await pB.$("#miniplayer-player-slot ~ div h4, h4.line-clamp-1");
if (!miniTitle) {
  check("the miniplayer appears after leaving the video", "missing", "present");
} else {
  await miniTitle.hover();
  await pB.waitForTimeout(400);
  const c = await miniTitle.evaluate((e) => {
    let bg = "rgba(0, 0, 0, 0)";
    let n = e;
    while (n && (bg === "rgba(0, 0, 0, 0)" || bg === "transparent")) {
      bg = getComputedStyle(n).backgroundColor;
      n = n.parentElement;
    }
    const L = (col) => {
      const [r, g, b] = col
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
      const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const [hi, lo] = [L(getComputedStyle(e).color), L(bg)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  });
  check("the hovered miniplayer title stays readable", c > 4, true);
}
await pB.close();

/* -------------------------------------- background play respects pause */

// Reported from the live site: pause a video, switch tab, and it starts
// again. Background play posted playVideo on every visibilitychange with
// no idea what the player was doing, so it overruled the pause button.
// It is on by default, so this reached everyone.
console.log("\nleaving the tab does not restart a paused video");
for (const [label, state, shouldResume] of [
  ["a playing video keeps playing", 1, true],
  ["a paused video stays paused", 2, false],
  ["a finished video stays finished", 0, false],
  ["an unstarted video stays unstarted", -1, false],
]) {
  const pC = await browser.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: "dark" });
  await pC.addInitScript(() => {
    localStorage.setItem("yt:theme", "dark");
    // This sandbox cannot reach youtube.com, and a blocked embed is not
    // rendered at all. Seed the reachability cache so an iframe mounts.
    sessionStorage.setItem(
      "yt:reach",
      JSON.stringify({ youtube: "ok", nocookie: "ok", thumbs: "ok", self: "ok", at: Date.now() }),
    );
    // The real contentWindow is cross-origin, so stand in for it and
    // record what the app posts to the embed.
    window.__posts = [];
    Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
      configurable: true,
      get() {
        return { postMessage: (m) => window.__posts.push(String(m)) };
      },
    });
  });
  await pC.goto(`${BASE}/watch?v=fixture0`, { waitUntil: "networkidle", timeout: 45000 });
  await pC.waitForTimeout(3500);
  const res = await pC.evaluate(async (st) => {
    const iframe = document.querySelector("iframe");
    if (!iframe) return { error: "no iframe mounted" };
    window.dispatchEvent(
      new MessageEvent("message", {
        data: JSON.stringify({ event: "infoDelivery", info: { playerState: st, currentTime: 12 } }),
      }),
    );
    await new Promise((r) => setTimeout(r, 200));
    window.__posts.length = 0;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise((r) => setTimeout(r, 1200));
    return { plays: window.__posts.filter((m) => m.includes("playVideo")).length };
  }, state);
  if (res.error) {
    check(label, res.error, "an iframe to test");
  } else {
    check(label, res.plays > 0, shouldResume);
  }
  await pC.close();
}

/* ---------------------------------------------- sighted layout defects */
/*
  Everything below was found by looking at screenshots while the audits
  reported zero defects. Each one is geometry the audits never asked about.
*/

console.log("\n[sighted layout]");

// The Shorts action rail is absolutely positioned. On a desktop it has to
// sit *beside* the 9/16 frame; the frame is `overflow-hidden`, so a rail
// drawn inside it covers the video.
{
  const pS = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pS.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  await pS.goto(`${BASE}/shorts`, { waitUntil: "networkidle", timeout: 45000 });
  await pS.waitForTimeout(3500);
  const geo = await pS.evaluate(() => {
    const frame = document.querySelector("[data-shorts-viewer] .aspect-\\[9\\/16\\]");
    const btns = [...document.querySelectorAll("[data-shorts-viewer] button[aria-label]")];
    if (!frame) return { error: "no shorts frame" };
    const f = frame.getBoundingClientRect();
    const rail = btns
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 40 && r.height > 40 && r.top > f.top + 40);
    return {
      railButtons: rail.length,
      overlapping: rail.filter((r) => r.left < f.right - 4).length,
    };
  });
  if (geo.error) {
    check("shorts rail geometry", geo.error, "a shorts frame");
  } else {
    check("shorts rail has its buttons at 1440", geo.railButtons >= 4, true);
    check("shorts rail sits beside the video, not on it", geo.overlapping, 0);
  }

  // A pressed thumb fills; it never recolours to the link blue. The state
  // only exists once something is liked, so press the button first --
  // checking it cold passes against the bug it is meant to catch.
  const likeBtn = await pS.$('[data-shorts-viewer] button[aria-label="Like"]:visible');
  check("the visible shorts like button is reachable", !!likeBtn, true);
  if (likeBtn) {
    await likeBtn.click();
    await pS.waitForTimeout(500);
  }
  const pressed = await pS.evaluate(() => {
    const visible = [
      ...document.querySelectorAll('[data-shorts-viewer] button[aria-label="Like"]'),
    ].find((b) => b.getBoundingClientRect().width > 40);
    const badge = visible ? visible.querySelector("span") : null;
    return {
      anyBlue: !!document.querySelector("[data-shorts-viewer] .text-yt-blue"),
      pressedColour: badge ? getComputedStyle(badge).color : null,
    };
  });
  check("a pressed shorts thumb is not recoloured blue", pressed.anyBlue, false);
  check("a pressed shorts thumb stays white", pressed.pressedColour, "rgb(255, 255, 255)");
  await pS.close();
}

// On a phone there is no room beside the video, so the rail overlays it --
// and then the caption and anything the player draws must clear the rail.
{
  const pS = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await pS.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  await pS.goto(`${BASE}/shorts`, { waitUntil: "networkidle", timeout: 45000 });
  await pS.waitForTimeout(3500);
  const phone = await pS.evaluate(() => {
    const btns = [...document.querySelectorAll("[data-shorts-viewer] button[aria-label]")]
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width > 40 && r.height > 40);
    if (!btns.length) return { error: "no rail buttons" };
    const railLeft = Math.min(...btns.map((r) => r.left));
    const panel = document.querySelector("[data-shorts-viewer] [data-reach-blocked]");
    let panelClears = true;
    if (panel) {
      for (const el of panel.querySelectorAll("p, h3, h4, span, div")) {
        if (!el.textContent.trim() || el.children.length) continue;
        const r = el.getBoundingClientRect();
        if (r.width && r.right > railLeft + 2) panelClears = false;
      }
    }
    return { railOnVideo: btns.length >= 4, panelClears };
  });
  if (phone.error) {
    check("shorts phone rail", phone.error, "rail buttons");
  } else {
    check("shorts rail overlays the video at 390", phone.railOnVideo, true);
    check("blocked-network text clears the phone rail", phone.panelClears, true);
  }
  await pS.close();
}

// The watch action row wrapped on a phone and orphaned its last buttons
// onto a second line. It scrolls sideways instead -- and a scrolling row
// must not let flex shrink its children.
{
  const pW = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
  await pW.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  await pW.goto(`${BASE}/watch?v=fixture0`, { waitUntil: "networkidle", timeout: 45000 });
  await pW.waitForTimeout(3500);
  const row = await pW.evaluate(() => {
    const share = [...document.querySelectorAll("button")].find((b) =>
      /share/i.test(b.textContent || ""),
    );
    if (!share) return { error: "no share button" };
    const bar = share.parentElement;
    const kids = [...bar.children].map((c) => c.getBoundingClientRect());
    const tops = new Set(kids.map((r) => Math.round(r.top)));
    const icon = share.querySelector("svg");
    return {
      lines: tops.size,
      scrolls: getComputedStyle(bar).overflowX,
      iconW: icon ? Math.round(icon.getBoundingClientRect().width) : 0,
      // like + divider + dislike all survive inside the pill group
      groupKids: bar.firstElementChild ? bar.firstElementChild.children.length : 0,
    };
  });
  if (row.error) {
    check("watch action row", row.error, "a share button");
  } else {
    check("watch actions stay on one line at 390", row.lines, 1);
    check("watch action row scrolls instead of wrapping", row.scrolls, "auto");
    check("action row icons are not squeezed", row.iconW, 24);
    check("like/dislike group keeps both halves", row.groupKids, 3);
  }
  await pW.close();
}

// A library row is a playlist row, not a search result: a 144px-tall row
// holding ~46px of text left most of its width empty.
{
  const pL = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pL.addInitScript(SEED);
  await pL.goto(`${BASE}/library?k=Watch+Later`, { waitUntil: "networkidle", timeout: 45000 });
  await pL.waitForTimeout(3500);
  const lib = await pL.evaluate(() => {
    const thumb = document.querySelector("main .yt-thumb, .yt-thumb");
    if (!thumb) return { error: "no rows" };
    const row = thumb.closest("article");
    return {
      thumbW: Math.round(thumb.getBoundingClientRect().width),
      rowH: Math.round(row.getBoundingClientRect().height),
      // Every row of Watch Later is saved; badging them all says nothing.
      badges: [...document.querySelectorAll(".yt-thumb span")].filter((s) =>
        /saved|محفوظ/i.test(s.textContent || ""),
      ).length,
    };
  });
  if (lib.error) {
    check("library row geometry", lib.error, "rows");
  } else {
    check("library uses the compact row thumbnail", lib.thumbW, 168);
    check("library rows are not oversized", lib.rowH <= 100, true);
    check("watch later does not badge every row saved", lib.badges, 0);
  }
  await pL.close();
}

// A meta line with neither views nor date must not reserve its line box,
// and a thumbnail that fails to load must not paint a torn-image glyph.
{
  const pM = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pM.addInitScript(SEED);
  await pM.goto(`${BASE}/library?k=Watch+Later`, { waitUntil: "networkidle", timeout: 45000 });
  await pM.waitForTimeout(3500);
  const meta = await pM.evaluate(() => {
    const brokenShown = [...document.querySelectorAll("article img")].filter(
      (i) => i.complete && i.naturalWidth === 0 && getComputedStyle(i).visibility !== "hidden",
    ).length;
    return { brokenShown };
  });
  check("a failed thumbnail does not paint a broken glyph", meta.brokenShown, 0);
  await pM.close();
}

// Tooltips are app-drawn. A native `title` renders the OS tooltip, which
// looks nothing like the reference and ignores the 300ms delay.
{
  const pT = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pT.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  const titled = [];
  for (const path of ["/", "/watch?v=fixture0", "/shorts"]) {
    await pT.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
    await pT.waitForTimeout(2500);
    titled.push(
      ...(await pT.evaluate(() =>
        [...document.querySelectorAll("[title]")]
          .filter((e) => !e.closest("[data-debug-panel]") && e.tagName !== "IFRAME")
          .map((e) => e.tagName + ":" + e.getAttribute("title").slice(0, 24)),
      )),
    );
  }
  check("no native OS tooltips", titled, []);
  await pT.close();
}

// Views and date are both optional. A rendered check cannot catch a
// regression here -- an empty block div is already zero-height -- so pin
// the guard at the source, in every layout that draws the line.
{
  const feed = await readFile(new URL("../src/components/Feed.tsx", import.meta.url), "utf8");
  check(
    "every meta line is guarded against being empty",
    feed.match(/\{metaLine && </g)?.length,
    3,
  );
  check("the meta line is built once", feed.match(/const metaLine =/g)?.length, 1);
}

/* ------------------------------------------- malformed stored records */
/*
  `Subscription.channel_name` is a required string in the type, but the
  records arrive from localStorage through an unchecked cast. One record
  without a name used to throw while rendering the guide, and the error
  boundary turned that into a blank "This page didn't load" for the whole
  app -- on every surface, not just the guide.
*/

console.log("\n[malformed stored records]");

{
  const pX = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pX.addInitScript(() => {
    localStorage.setItem("yt:theme", "dark");
    localStorage.setItem(
      "yt.subs",
      JSON.stringify([
        { channel_id: "UCgood", channel_name: "Veritasium" },
        { channel_id: "UCnameless" }, // written by an older build
        { channel_id: "UCnull", channel_name: null },
        null,
        "not an object",
        { channel_name: "no id at all" },
      ]),
    );
  });
  const errors = [];
  pX.on("pageerror", (e) => errors.push("pageerror: " + String(e.message).slice(0, 60)));
  // A render throw caught by an error boundary never reaches `pageerror`,
  // which is why watching only that reported a clean run over a crash.
  pX.on("console", (m) => {
    if (m.type() !== "error") return;
    const txt = m.text();
    if (/is not iterable|is not a function|Cannot read propert/.test(txt)) {
      errors.push("console: " + txt.slice(0, 60));
    }
  });

  for (const path of ["/", "/results?search_query=lofi", "/subscriptions"]) {
    await pX.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
    await pX.waitForTimeout(2500);
    const state = await pX.evaluate(() => ({
      crashed: /didn't load|went wrong on our end/i.test(document.body.innerText),
      guideRows: document.querySelectorAll(".yt-guide-item").length,
    }));
    check(`${path} survives a malformed subscription`, state.crashed, false);
    check(`${path} still renders its guide`, state.guideRows > 3, true);
  }

  // The usable records render; the unusable ones are dropped, and the one
  // that is merely missing a name stays reachable with a readable label.
  const named = await pX.evaluate(() =>
    [...document.querySelectorAll(".yt-guide-item")]
      .map((b) => b.textContent.trim())
      .filter((x) => /veritasium|unnamed|قناة بلا/i.test(x)),
  );
  check(
    "a named subscription renders",
    named.some((x) => /veritasium/i.test(x)),
    true,
  );
  check(
    "a nameless subscription is labelled, not blank",
    named.some((x) => /unnamed|قناة بلا/i.test(x)),
    true,
  );
  check(
    "no record renders as an empty row",
    named.some((x) => x === ""),
    false,
  );
  check("nothing threw while rendering", errors, []);
  await pX.close();
}

// The same unchecked cast feeds the shared Avatar, whose hue came from an
// unguarded spread of the name. Re-implementing that computation in the
// page would only test the copy, so assert the real source.
{
  const feed = await readFile(new URL("../src/components/Feed.tsx", import.meta.url), "utf8");
  check("the avatar spreads a guarded name", /\[\.\.\.safeName\]/.test(feed), true);
  check("the avatar never spreads the raw name", /\[\.\.\.name\]/.test(feed), false);
  const sidebar = await readFile(new URL("../src/components/Sidebar.tsx", import.meta.url), "utf8");
  check("the guide does not hand-roll its own avatar", /hsl\(\$\{/.test(sidebar), false);
  const store = await readFile(new URL("../src/lib/store.ts", import.meta.url), "utf8");
  check(
    "every subscription read is normalised",
    store.match(/normalizeSubs\(read\("yt\.subs"/g)?.length,
    4,
  );
  check(
    "no raw cast of stored subscriptions survives",
    /read<Subscription\[\]>\("yt\.subs"/.test(store),
    false,
  );
}

/* ---------------------------------------- localisation and menu glyphs */

console.log("\n[localisation and menu glyphs]");

// The rebrand swept the English dictionary and left Arabic naming the
// product it was renamed away from.
{
  const i18n = await readFile(new URL("../src/lib/i18n.ts", import.meta.url), "utf8");
  const ar = i18n.slice(i18n.indexOf("  ar:"));
  // Takeout/import strings genuinely mean the real YouTube and stay.
  const leaks = [...ar.matchAll(/^\s{4}(\w+):\s*"([^"]*يوتيوب[^"]*)"/gm)]
    .map((m) => m[1])
    .filter((k) => !/import|sync|channels/i.test(k));
  check("no Arabic string still names the old brand", leaks, []);

  // Both dictionaries must answer the same keys, or a surface renders a
  // raw key in one language and prose in the other.
  const keysOf = (b) => [...b.matchAll(/^\s{4}([a-zA-Z_]\w*)\s*:/gm)].map((m) => m[1]);
  const en = i18n.slice(i18n.indexOf("  en:"), i18n.indexOf("  ar:"));
  const E = keysOf(en);
  const A = new Set(keysOf(ar));
  check(
    "every English key has an Arabic translation",
    E.filter((k) => !A.has(k)),
    [],
  );
}

// Both reach the network directly. Without a fixture they render nothing
// in fixture mode, so the surface can never be seen or tested.
{
  const server = await readFile(new URL("../src/lib/youtube.server.ts", import.meta.url), "utf8");
  for (const fn of ["suggest", "browsePage"]) {
    const at = server.indexOf(`export async function ${fn}(`);
    const body = server.slice(at, at + 400);
    check(`${fn}() has a fixture guard`, /USE_FIXTURE/.test(body), true);
  }
}

// Three different menu actions must not share one drawing.
{
  const icons = await readFile(new URL("../src/components/yt-icons.tsx", import.meta.url), "utf8");
  const paths = [...icons.matchAll(/export function (\w+)\(p: IconProps\) \{([\s\S]*?)\n\}/g)].map(
    (m) => [m[1], (m[2].match(/d="([^"]+)"/g) || []).join("|")],
  );
  const bySig = new Map();
  for (const [name, sig] of paths) {
    if (!sig) continue;
    bySig.set(sig, [...(bySig.get(sig) || []), name]);
  }
  const dupes = [...bySig.values()].filter((names) => names.length > 1);
  check("no two icons are the same drawing", dupes, []);
  const saveBody = icons.slice(
    icons.indexOf("export function SaveIcon"),
    icons.indexOf("export function SaveIcon") + 180,
  );
  check("SaveIcon reuses one drawing instead of redrawing it", /ListPlusIcon/.test(saveBody), true);
}

{
  const pM = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  await pM.addInitScript(() => localStorage.setItem("yt:theme", "dark"));
  await pM.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
  await pM.waitForTimeout(3000);
  const opened = await tryClick(pM, "article button[aria-haspopup]");
  check("a card overflow menu opens", opened, true);
  await pM.waitForTimeout(900);
  const menu = await pM.evaluate(() => {
    const items = [...document.querySelectorAll("[role=menuitem]")];
    if (!items.length) return { error: "no menu items" };
    const glyph = (el) => {
      const svg = el.querySelector("svg");
      return svg ? [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d")).join("|") : "";
    };
    const sigs = items.map(glyph).filter(Boolean);
    const colours = [...new Set(items.map((i) => getComputedStyle(i).color))];
    return { items: items.length, distinct: new Set(sigs).size, total: sigs.length, colours };
  });
  if (menu.error) {
    check("overflow menu", menu.error, "menu items");
  } else {
    check("every menu item has its own glyph", menu.distinct, menu.total);
    // A colour that marks feedback as destructive while the item that
    // really deletes saved state stays neutral says the opposite of what
    // it means, so the menu is uniform.
    check("menu items share one text colour", menu.colours.length, 1);
  }
  await pM.close();
}

// The suggestion panel drops from the search pill and must not overhang
// it -- `inset-x-0` stretched it across the submit button too.
{
  for (const [lang, q] of [
    ["en", "lofi"],
    ["ar", "قهوة"],
  ]) {
    const pS = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      colorScheme: "dark",
    });
    await pS.addInitScript((l) => {
      localStorage.setItem("yt:theme", "dark");
      localStorage.setItem("yt_lang", l);
    }, lang);
    await pS.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
    await pS.waitForTimeout(3000);
    const input = await pS.$("input[placeholder]");
    if (!input) {
      check(`${lang} search input exists`, false, true);
      await pS.close();
      continue;
    }
    await input.click();
    await pS.keyboard.type(q, { delay: 40 });
    await pS.waitForTimeout(1200);
    const geo = await pS.evaluate(() => {
      const form = document.querySelector("header form");
      const pill = form?.firstElementChild;
      const panel = form?.querySelector(".dropdown-in");
      if (!panel || !pill) return { error: "no suggestion panel" };
      const pr = panel.getBoundingClientRect();
      const br = pill.getBoundingClientRect();
      return {
        count: panel.querySelectorAll("button").length,
        overhang: Math.round(Math.max(pr.right - br.right, br.left - pr.left)),
      };
    });
    if (geo.error) {
      check(`${lang} suggestions render`, geo.error, "a panel");
    } else {
      check(`${lang} suggestions render`, geo.count > 0, true);
      check(`${lang} suggestion panel matches the search pill`, geo.overhang <= 2, true);
    }
    await pS.close();
  }
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
