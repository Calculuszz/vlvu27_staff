"use client";

import { useEffect } from "react";

const isAdmin = (path: string) => /(^|\/)admin(\/|$)/.test(path);

/** Which way the page moves when this link opens. */
export function directionOf(link: HTMLAnchorElement, from: string) {
  const to = link.pathname;
  // Pages to work in, and pages next to each other, do not move sideways.
  if (link.closest("nav[aria-label]") || (isAdmin(from) && isAdmin(to)))
    return "beside";
  if ("back" in link.dataset) return "back";
  return to === "/" || from.startsWith(`${to}/`) ? "back" : "forward";
}

/** Tells globals.css which way to move, before Next.js opens the page. */
export function PageMotion() {
  useEffect(() => {
    function note({ target }: MouseEvent) {
      const link = target instanceof Element && target.closest("a[href]");
      if (link instanceof HTMLAnchorElement)
        document.documentElement.dataset.going = directionOf(
          link,
          location.pathname,
        );
    }
    addEventListener("click", note, true);
    return () => removeEventListener("click", note, true);
  }, []);
  return null;
}
