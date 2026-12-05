/**
 * The hover tooltip, attached once for the whole document.
 *
 * The product was relying on the `title` attribute, which hands the job
 * to the operating system: a pale yellow box in the wrong typeface,
 * placed at the cursor rather than under the control, after a delay the
 * page does not control. The reference never shows an OS tooltip. It
 * draws its own, under the control, in its own type.
 *
 * This cannot be done with a `::after` pseudo-element, because the
 * controls that need tooltips are the same ones the ripple just gave
 * `overflow: hidden` -- a pseudo-element tooltip would be clipped to the
 * button. So the tooltip is a single fixed-position node parented to the
 * body, which is also how the reference does it.
 *
 * Reads `data-tip`; `title` is left alone where it is genuinely a long
 * label rather than a tooltip (a video title on a marquee, say).
 */

const DELAY_MS = 300;
const GAP_PX = 6;

let node: HTMLDivElement | null = null;
let timer: number | undefined;

function hide(): void {
  window.clearTimeout(timer);
  node?.remove();
  node = null;
}

function show(host: HTMLElement, text: string): void {
  hide();

  const tip = document.createElement("div");
  tip.className = "yt-tip";
  tip.textContent = text;
  tip.setAttribute("role", "tooltip");
  document.body.appendChild(tip);
  node = tip;

  const hostBox = host.getBoundingClientRect();
  const tipBox = tip.getBoundingClientRect();

  // Centred under the control, then pulled back inside the viewport if
  // that would push it off an edge -- the masthead's last button is hard
  // against the right edge on a narrow window.
  let left = hostBox.left + hostBox.width / 2 - tipBox.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - tipBox.width - 8));

  let top = hostBox.bottom + GAP_PX;
  if (top + tipBox.height > window.innerHeight - 8) {
    top = hostBox.top - tipBox.height - GAP_PX;
  }

  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
}

function onEnter(event: Event): void {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const host = target.closest<HTMLElement>("[data-tip]");
  const text = host?.dataset["tip"];
  if (!host || !text) return;

  window.clearTimeout(timer);
  timer = window.setTimeout(() => show(host, text), DELAY_MS);
}

let attached = false;

/** Idempotent: safe to call from an effect that may run more than once. */
export function installTooltips(): () => void {
  if (typeof document === "undefined" || attached) return () => {};
  attached = true;

  // `pointerover`/`pointerout` bubble, unlike `pointerenter`/`pointerleave`,
  // so one pair of listeners covers controls mounted at any time.
  document.addEventListener("pointerover", onEnter, { passive: true });
  document.addEventListener("pointerout", hide, { passive: true });
  // A tooltip must never survive the thing it describes being used.
  document.addEventListener("pointerdown", hide, { passive: true });
  window.addEventListener("scroll", hide, { passive: true, capture: true });
  window.addEventListener("blur", hide);

  return () => {
    document.removeEventListener("pointerover", onEnter);
    document.removeEventListener("pointerout", hide);
    document.removeEventListener("pointerdown", hide);
    window.removeEventListener("scroll", hide, { capture: true });
    window.removeEventListener("blur", hide);
    hide();
    attached = false;
  };
}
