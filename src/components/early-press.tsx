"use client";

import { useEffect } from "react";
import { openMenu } from "@/app/notifications/open-menu";

const PRESSABLE = "a[href], button, label";
/** Further than this a finger scrolls, longer than this it holds. */
const TAP_PX = 12;
const TAP_MS = 600;
/** The second half of a double tap is not meant for the page that just opened. */
const DOUBLE_MS = 350;
/** How many frames a page may take to stop moving. */
const FRAMES = 20;

type Spot = { x: number; y: number; at: number };

const spotOf = ({ clientX, clientY }: MouseEvent): Spot => ({
  x: clientX,
  y: clientY,
  at: performance.now(),
});
const isNear = (a: Spot, b: Spot, ms: number) =>
  Math.hypot(a.x - b.x, a.y - b.y) <= TAP_PX && Math.abs(a.at - b.at) <= ms;

const pressableAt = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>(PRESSABLE)
    : undefined;

/** The moving parts of a page that is opening (globals.css). */
const moving = () =>
  document
    .getAnimations()
    .filter(
      ({ effect }) =>
        effect instanceof KeyframeEffect &&
        effect.pseudoElement?.startsWith("::view-transition"),
    );

/**
 * While a page opens, the browser shows pictures of the bar and the menu, and
 * the real ones can not be pressed. A tap on them ends the movement and is then
 * given to what is really there.
 */
export function EarlyPress() {
  useEffect(() => {
    let down: Spot | undefined;
    let waiting: Spot | undefined;
    let given: Spot | undefined;
    let last: Spot | undefined;

    function press(event: PointerEvent) {
      down = undefined;
      if (!event.isPrimary || event.button !== 0) return;
      if (pressableAt(event.target)) return;
      const parts = moving();
      if (parts.length === 0) return;
      const spot = spotOf(event);
      if (last && isNear(last, spot, DOUBLE_MS)) return;
      down = spot;
      for (const part of parts) part.finish();
    }

    function release(event: PointerEvent) {
      const spot = spotOf(event);
      if (!down || !isNear(down, spot, TAP_MS)) return;
      down = undefined;
      waiting = spot;
      give(spot, FRAMES);
    }

    function give(spot: Spot, frames: number) {
      requestAnimationFrame(() => {
        if (waiting !== spot) return;
        const parts = moving();
        for (const part of parts) part.finish();
        const found = pressableAt(document.elementFromPoint(spot.x, spot.y));
        if (found && parts.length === 0) {
          waiting = undefined;
          given = spotOf(
            new MouseEvent("click", { clientX: spot.x, clientY: spot.y }),
          );
          found.click();
        } else if (frames > 0) give(spot, frames - 1);
        else waiting = undefined;
      });
    }

    function cancel() {
      down = undefined;
    }

    function click(event: MouseEvent) {
      if (!event.isTrusted) return;
      const spot = spotOf(event);
      // The browser's own click for the same tap, which comes late on some phones.
      if (given && isNear(given, spot, TAP_MS)) {
        given = undefined;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      last = spot;
      if (pressableAt(event.target)) waiting = undefined;
    }

    /** React does not run anything in a page that is still waiting for the server. */
    function unheard(event: MouseEvent) {
      const button = pressableAt(event.target);
      if (button && "menu" in button.dataset && !event.defaultPrevented)
        openMenu();
    }

    addEventListener("pointerdown", press, true);
    addEventListener("pointerup", release, true);
    addEventListener("pointercancel", cancel, true);
    addEventListener("click", click, true);
    addEventListener("click", unheard);
    return () => {
      waiting = undefined;
      removeEventListener("pointerdown", press, true);
      removeEventListener("pointerup", release, true);
      removeEventListener("pointercancel", cancel, true);
      removeEventListener("click", click, true);
      removeEventListener("click", unheard);
    };
  }, []);
  return null;
}
