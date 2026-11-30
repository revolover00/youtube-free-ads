/**
 * Sandbox capability probe. Answers three questions with evidence rather
 * than assumption, and prints a table the STATUS.md write-up is built from:
 *   1. can anything here reach youtube.com (and the other hosts the brief
 *      assumes: Google Fonts, the Data API)?
 *   2. is there a working headless browser, and is it Playwright?
 *   3. can images be produced and read back?
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

const rows = [];
const row = (what, result, detail) => rows.push({ what, result, detail });

// ---- 1. network -----------------------------------------------------------
const hosts = [
  ["https://www.youtube.com/", "reference site (home/watch/search)"],
  ["https://www.youtube-nocookie.com/", "embed domain"],
  ["https://i.ytimg.com/", "thumbnails / storyboards"],
  ["https://fonts.googleapis.com/", "Roboto, per the brief"],
  ["https://www.googleapis.com/youtube/v3/", "Data API v3"],
  ["https://registry.npmjs.org/", "control: allowed host"],
];
for (const [url, why] of hosts) {
  let code = "000",
    err = "";
  try {
    code = execFileSync(
      "curl",
      ["-s", "-o", "/dev/null", "-w", "%{http_code}", "--max-time", "10", url],
      { encoding: "utf8" },
    ).trim();
  } catch (e) {
    err = String(e.message).slice(0, 60);
  }
  // Separate "name does not resolve" from "connection is killed", because
  // they call for different workarounds and only one of them is a block.
  let dns = "no";
  try {
    const host = new URL(url).hostname;
    execFileSync("getent", ["hosts", host], { encoding: "utf8" });
    dns = "yes";
  } catch {
    dns = "no";
  }
  row(url, code === "000" ? "UNREACHABLE" : `HTTP ${code}`, `dns=${dns}; ${why}${err}`);
}

// ---- 2. headless browser --------------------------------------------------
// The shipped archives are brotli, which tar will not read on its own.
if (!existsSync("/tmp/allibs/lib")) {
  mkdirSync("/tmp/allibs", { recursive: true });
  writeFileSync(
    "/tmp/allibs.tar",
    brotliDecompressSync(readFileSync("node_modules/@sparticuz/chromium/bin/al2023.tar.br")),
  );
  execFileSync("tar", ["-xf", "/tmp/allibs.tar", "-C", "/tmp/allibs"]);
}
let exe = "";
try {
  const chromium = (await import("@sparticuz/chromium")).default;
  exe = await chromium.executablePath();
  row("chromium binary", "OK", `${exe} (${(statSync(exe).size / 1e6).toFixed(0)} MB, from npm)`);
} catch (e) {
  row("chromium binary", "FAIL", String(e.message).slice(0, 120));
}

let puppeteerVersion = "";
try {
  const puppeteer = (await import("puppeteer-core")).default;
  const browser = await puppeteer.launch({
    executablePath: exe,
    headless: "shell",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--single-process",
    ],
  });
  puppeteerVersion = await browser.version();
  await browser.close();
  row("puppeteer-core", "OK", puppeteerVersion);
} catch (e) {
  row("puppeteer-core", "FAIL", String(e.message).slice(0, 160));
}

// Playwright specifically, since the brief names it.
let pwInstalled = false;
try {
  await import("playwright-core");
  pwInstalled = true;
} catch {
  pwInstalled = false;
}
row(
  "playwright-core (npm package)",
  pwInstalled ? "INSTALLED" : "not installed",
  "registry.npmjs.org is reachable",
);
if (pwInstalled) {
  try {
    const { chromium: pw } = await import("playwright-core");
    const b = await pw.launch({ executablePath: exe, args: ["--no-sandbox", "--single-process"] });
    const v = b.version();
    await b.close();
    row("playwright-core driving that binary", "OK", v);
  } catch (e) {
    row(
      "playwright-core driving that binary",
      "FAIL",
      String(e.message).split("\n")[0].slice(0, 160),
    );
  }
}

// The decisive test for the brief: curl being blocked is one thing, but can
// the *browser* load the reference pages? If it cannot, there is nothing to
// measure and no screenshot to take.
try {
  const { chromium: pw } = await import("playwright-core");
  const b = await pw.launch({ executablePath: exe, args: ["--no-sandbox", "--single-process"] });
  const pg = await b.newPage();
  let verdict = "";
  try {
    const r = await pg.goto("https://www.youtube.com/", {
      timeout: 20000,
      waitUntil: "domcontentloaded",
    });
    verdict = `LOADED HTTP ${r?.status()}`;
  } catch (e) {
    verdict = String(e.message).split("\n")[0].slice(0, 110);
  }
  row(
    "browser navigating to the reference",
    verdict.startsWith("LOADED") ? "OK" : "UNREACHABLE",
    verdict,
  );
  await b.close();
} catch (e) {
  row("browser navigating to the reference", "FAIL", String(e.message).slice(0, 120));
}

// Can a screenshot be produced at all? That decides whether the verify loop
// can be visual or has to be numeric.
try {
  const { chromium: pw } = await import("playwright-core");
  const b = await pw.launch({ executablePath: exe, args: ["--no-sandbox", "--single-process"] });
  const pg = await b.newPage({ viewport: { width: 320, height: 120 } });
  await pg.setContent(
    "<body style='margin:0;background:#0f0f0f;color:#f1f1f1;font:500 16px sans-serif'>probe</body>",
  );
  mkdirSync("reference/probe", { recursive: true });
  await pg.screenshot({ path: "reference/probe/selftest.png" });
  await b.close();
  row(
    "screenshot written",
    existsSync("reference/probe/selftest.png") ? "OK" : "FAIL",
    "reference/probe/selftest.png",
  );
} catch (e) {
  row("screenshot written", "FAIL", String(e.message).slice(0, 120));
}

console.log(JSON.stringify(rows, null, 2));
