/**
 * Theme selection.
 *
 * Three states, not two: "device" follows the OS, and the two explicit
 * choices override it. That matters because the appearance menu has to be
 * able to say "Use device theme" and mean it — a boolean cannot express the
 * difference between "the user picked dark" and "the device is dark".
 */

export type ThemeChoice = "device" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_KEY = "yt:theme";

/** The media query that answers "what is the OS set to right now". */
export function deviceTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function storedChoice(): ThemeChoice {
  if (typeof localStorage === "undefined") return "device";
  const raw = localStorage.getItem(THEME_KEY);
  return raw === "light" || raw === "dark" || raw === "device" ? raw : "device";
}

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  return choice === "device" ? deviceTheme() : choice;
}

/** Writes the attribute the stylesheet keys off. */
export function applyTheme(choice: ThemeChoice): ResolvedTheme {
  const resolved = resolveTheme(choice);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", resolved);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "light" ? "#ffffff" : "#0f0f0f");
  }
  return resolved;
}

export function setTheme(choice: ThemeChoice): ResolvedTheme {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private mode: the choice just will not persist */
  }
  return applyTheme(choice);
}

/**
 * Runs before first paint, inlined into the document head. Anything that
 * waits for React has already let the wrong palette render for a frame, and
 * on a light-theme device that frame is a full-screen black flash.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{
var c=localStorage.getItem(${JSON.stringify(THEME_KEY)})||"device";
var r=c==="light"||c==="dark"?c:(window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");
document.documentElement.setAttribute("data-theme",r);
}catch(e){document.documentElement.setAttribute("data-theme","dark");}})();`;
