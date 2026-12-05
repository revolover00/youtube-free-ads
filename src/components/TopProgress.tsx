import { useEffect, useRef, useState } from "react";

/**
 * The thin red bar across the very top of the window while a page is
 * loading.
 *
 * The reference shows this on every navigation and the product had no
 * equivalent, so a slow page simply sat there -- the skeleton grid tells
 * you the feed is coming but nothing tells you the app is working on a
 * watch page, a channel or a playlist.
 *
 * It fills toward 90% and waits there rather than reaching the end on a
 * timer, because the bar is a claim that work is in progress and running
 * to 100% before the work finishes would be a false one. The last 10%
 * only happens when the content actually arrives.
 */
export function TopProgress({ active }: { active: boolean }) {
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const clearTimers = () => {
      timers.current.forEach(window.clearTimeout);
      timers.current = [];
    };

    if (active) {
      clearTimers();
      setVisible(true);
      setWidth(0);
      // Two frames: the browser has to see 0 painted before it will
      // transition away from it, or the bar jumps straight to 90.
      timers.current.push(window.setTimeout(() => setWidth(90), 30));
      return clearTimers;
    }

    if (!visible) return clearTimers;

    setWidth(100);
    timers.current.push(
      window.setTimeout(() => {
        setVisible(false);
        setWidth(0);
      }, 260),
    );
    return clearTimers;
    // `visible` is read to decide whether there is a bar to finish, but
    // must not re-trigger this effect -- it is set inside it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (!visible) return null;

  return (
    <div
      className="yt-topbar"
      style={{
        width: `${width}%`,
        // Easing out over three seconds is what makes the fill read as
        // decelerating progress rather than a fixed-length animation.
        transition:
          width === 100 ? "width 0.15s ease-out" : "width 3s cubic-bezier(0, 0.6, 0.3, 1)",
        opacity: width === 100 ? 0 : 1,
      }}
      role="progressbar"
      aria-hidden="true"
    />
  );
}
