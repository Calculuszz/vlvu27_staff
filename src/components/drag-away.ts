import { useEffect } from "react";

/** From this width the paper is in the middle of the screen, and stays there. */
const WIDE = 640;
/** Pixels per millisecond of a flick, however short. */
const FLICK = 0.5;

/** Pulls back harder the further it goes, for a direction that leads nowhere. */
const rubber = (distance: number) =>
  (distance * 0.55 * 200) / (200 + 0.55 * distance);

/**
 * Lets a paper at the bottom of a phone follow the finger, and closes it when it
 * was pulled far enough or flicked down. Otherwise it goes back up.
 */
export function useDragAway(
  sheet: React.RefObject<HTMLDialogElement | null>,
  /** Then it can be moved a little, but not closed. */
  locked = false,
) {
  useEffect(() => {
    const paper = sheet.current;
    if (!paper) return;
    let start: { x: number; y: number } | undefined;
    let moving = false;
    let leaving = false;
    let last = { y: 0, at: 0 };
    let speed = 0;
    let by = 0;

    function show(distance: number, seconds = 0) {
      by = distance;
      const { style } = paper!;
      style.transition = seconds
        ? `translate ${seconds}s cubic-bezier(0.2, 0.9, 0.3, 1)`
        : "none";
      style.translate = distance ? `0 ${distance}px` : "";
      style.setProperty(
        "--shown",
        String(1 - Math.max(0, distance) / (paper!.offsetHeight || 1)),
      );
    }

    function down(event: TouchEvent) {
      const [finger, second] = event.touches;
      const target = event.target as Element;
      start =
        !finger ||
        second ||
        leaving ||
        innerWidth >= WIDE ||
        // Words are picked and boxes are scrolled there.
        target.closest("input, textarea, select")
          ? undefined
          : { x: finger.clientX, y: finger.clientY };
      last = { y: start?.y ?? 0, at: event.timeStamp };
      speed = 0;
    }

    function move(event: TouchEvent) {
      const finger = event.touches[0];
      if (!start || !finger) return;
      const y = finger.clientY - start.y;
      if (!moving) {
        const x = Math.abs(finger.clientX - start.x);
        if (Math.abs(y) < 6 && x < 6) return;
        // The paper is being read, so it scrolls first.
        if (y < x || paper!.scrollTop > 0) {
          start = undefined;
          return;
        }
        moving = true;
        start.y = finger.clientY;
        return;
      }
      if (event.cancelable) event.preventDefault();
      speed =
        (finger.clientY - last.y) / Math.max(1, event.timeStamp - last.at);
      last = { y: finger.clientY, at: event.timeStamp };
      show(locked || y < 0 ? Math.sign(y) * rubber(Math.abs(y)) : y);
    }

    function up() {
      start = undefined;
      if (!moving) return;
      moving = false;
      const height = paper!.offsetHeight;
      if (locked || (by < height * 0.35 && speed < FLICK) || speed < -FLICK) {
        show(0, 0.42);
        return;
      }
      leaving = true;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      show(height, 0.26);
      setTimeout(() => paper!.close(), still ? 0 : 240);
    }

    paper.addEventListener("touchstart", down, { passive: true });
    // Not passive, so that the page does not scroll at the same time.
    paper.addEventListener("touchmove", move, { passive: false });
    paper.addEventListener("touchend", up);
    paper.addEventListener("touchcancel", up);
    return () => {
      paper.removeEventListener("touchstart", down);
      paper.removeEventListener("touchmove", move);
      paper.removeEventListener("touchend", up);
      paper.removeEventListener("touchcancel", up);
    };
  }, [sheet, locked]);
}
