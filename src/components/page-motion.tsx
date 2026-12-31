"use client";

import { useEffect } from "react";
import { noteOpening } from "./opening";

const isAdmin = (path: string) => /(^|\/)admin(\/|$)/.test(path);

/** Which way the page moves when this link opens. */
export function directionOf(link: HTMLAnchorElement, from: string) {
  const to = link.pathname;
  // Two parts of one page. What they share must not move at all.
  if (link.closest("nav[data-parts]")) return "still";
  // Pages to work in, and pages next to each other, do not move sideways.
  if (link.closest("nav[aria-label]") || (isAdmin(from) && isAdmin(to)))
    return "beside";
  if ("back" in link.dataset) return "back";
  return to === "/" || from.startsWith(`${to}/`) ? "back" : "forward";
}

/**
 * A box shakes when it becomes wrong (globals.css). One that was wrong already
 * shakes again when the form is sent again.
 */
function shakeAgain({ target }: SubmitEvent) {
  if (!(target instanceof HTMLFormElement)) return;
  requestAnimationFrame(() => {
    const boxes = target.querySelectorAll<HTMLElement>("[aria-invalid=true]");
    for (const { style } of boxes) style.animation = "none";
    // Looked at in between, or the browser would not see that it was away.
    void target.offsetWidth;
    for (const { style } of boxes) style.animation = "";
  });
}

/** Tells globals.css which way to move, before Next.js opens the page. */
export function PageMotion() {
  useEffect(() => {
    function note({ target }: MouseEvent) {
      const link = target instanceof Element && target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const going = directionOf(link, location.pathname);
      document.documentElement.dataset.going = noteOpening(link, going)
        ? "open"
        : going;
    }
    addEventListener("click", note, true);
    addEventListener("submit", shakeAgain);
    return () => {
      removeEventListener("click", note, true);
      removeEventListener("submit", shakeAgain);
    };
  }, []);
  return null;
}
