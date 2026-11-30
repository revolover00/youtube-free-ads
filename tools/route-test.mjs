/**
 * Deep links have to land where the navigation lands.
 *
 * Clicking a guide entry and typing the same URL are two paths to one
 * destination, and they were diverging: /library and /shorts both fell
 * through to the home feed on a cold load, so a refresh or a shared link
 * quietly showed the wrong page.
 *
 *   LD_LIBRARY_PATH=/tmp/allibs/lib node tools/route-test.mjs
 */
import { chromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
let pass = 0,
  fail = 0;

function check(what, got, want) {
  const ok = got === want;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) console.log(`       expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
}

const browser = await chromium.launch({
  executablePath: await sparticuz.executablePath(),
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

/** Which page is actually on screen, judged by what it renders. */
async function landedOn(page) {
  return page.evaluate(() => {
    if (document.querySelector("[data-shorts-viewer]")) return "shorts";
    const text = document.body.innerText;
    // The home feed is the thing everything was falling through to.
    const chips = document.querySelectorAll(".yt-chip").length > 3;
    const banner = /sync your subscriptions/i.test(text);
    if (chips && banner) return "home";
    if (/watch later|liked videos|history/i.test(text) && !chips) return "library";
    return "other";
  });
}

/** Which guide entry is lit. The highlight used to be set only by clicks. */
async function highlighted(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.yt-guide-item[data-active="true"]');
    return el ? el.textContent.trim() : null;
  });
}

async function open(path, settle = 3500) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(settle);
  return page;
}

console.log("\na typed /library URL opens the library, not the feed");
let page = await open("/library");
check("the library is what renders", await landedOn(page), "library");
await page.close();

console.log("\na typed /shorts URL opens the shorts viewer, not the feed");
page = await open("/shorts");
check("the viewer is what renders", await landedOn(page), "shorts");
await page.close();

console.log("\nthe guide highlight follows a typed URL too");
page = await open("/library");
check("/library does not leave Home lit", await highlighted(page), null);
await page.close();

page = await open("/subscriptions");
check("/subscriptions lights Subscriptions", await highlighted(page), "Subscriptions");
await page.close();

page = await open("/library?k=Watch+Later");
check("/library?k=Watch Later lights Watch Later", await highlighted(page), "Watch Later");
await page.close();

console.log("\npages resolve to content, not to a permanent skeleton");
page = await open("/subscriptions");
check(
  "/subscriptions with no subs shows the empty state, not skeletons",
  await page.evaluate(() => {
    const skeletons = document.querySelectorAll(".animate-pulse, [data-skeleton]").length;
    const empty = /no subscribed channels yet/i.test(document.body.innerText);
    return empty && skeletons === 0;
  }),
  true,
);
await page.close();

page = await open("/playlist?list=WL");
check(
  "/playlist renders the list, not an error",
  await page.evaluate(() => !/something went wrong/i.test(document.body.innerText)),
  true,
);
await page.close();

page = await open("/channel/UCX6OQ3DkcsbYNE6H8uQQuVA");
check(
  "/channel renders a channel name",
  await page.evaluate(() => !!document.body.innerText.match(/Veritasium/)),
  true,
);
await page.close();

console.log("\nthe Shorts shelf sits on a row boundary");
page = await open("/");
check(
  "shelf lands after exactly one full row",
  await page.evaluate(() => {
    const g = document.querySelector(".yt-grid");
    if (!g) return "no grid";
    const cols = getComputedStyle(g)
      .gridTemplateColumns.split(" ")
      .filter((t) => t.trim()).length;
    const at = [...g.children].findIndex((k) => k.id === "shorts-shelf");
    return at === -1 ? "no shelf" : at === cols ? "aligned" : `shelf at ${at} of ${cols} cols`;
  }),
  "aligned",
);
await page.close();

console.log("\nthe destinations that already worked still work");
page = await open("/");
check("/ is the home feed", await landedOn(page), "home");
check("/ still lights Home", await highlighted(page), "Home");
await page.close();

page = await open("/watch?v=dQw4w9WgXcQ");
check(
  "/watch shows the player, not the feed",
  await page.evaluate(() => !!document.querySelector("#persistent-player")),
  true,
);
await page.close();

await browser.close();
console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail ? 1 : 0);
