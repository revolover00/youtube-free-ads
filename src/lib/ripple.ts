/**
 * The press ripple, attached once for the whole document.
 *
 * A delegated listener rather than a wrapper component or a hook at every
 * call site: the controls that need this are spread over seventeen files
 * and several hundred call sites, and threading a prop through all of
 * them would be a large diff that is easy to get half-right. One listener
 * on the document covers every control that already carries one of the
 * shared control classes, including controls rendered later.
 */

/** Controls that answer a press, matching the reference's behaviour. */
const HOSTS = ".yt-icon-btn, .yt-pill, .yt-chip, .yt-guide-item, .yt-mini-item";

function spawn(event: PointerEvent): void {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const host = target.closest<HTMLElement>(HOSTS);
  if (!host || host.hasAttribute("disabled")) return;

  const box = host.getBoundingClientRect();
  if (box.width === 0 || box.height === 0) return;

  /*
    The circle has to reach the furthest corner from where the press
    landed, or a press near one edge leaves the opposite side untouched.
  */
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));

  const circle = document.createElement("span");
  circle.className = "yt-ripple";
  circle.style.width = `${radius * 2}px`;
  circle.style.height = `${radius * 2}px`;
  circle.style.left = `${x - radius}px`;
  circle.style.top = `${y - radius}px`;

  circle.addEventListener("animationend", () => circle.remove(), { once: true });
  host.appendChild(circle);

  // A press that never ends -- the pointer leaves the window mid-gesture,
  // the element unmounts -- must not leave the circle behind.
  window.setTimeout(() => circle.remove(), 900);
}

let attached = false;

/** Idempotent: safe to call from an effect that may run more than once. */
export function installRipple(): () => void {
  if (typeof document === "undefined" || attached) return () => {};
  attached = true;
  document.addEventListener("pointerdown", spawn, { passive: true });
  return () => {
    document.removeEventListener("pointerdown", spawn);
    attached = false;
  };
}
