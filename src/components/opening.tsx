"use client";

import { useLayoutEffect } from "react";

/** How long a card takes to become a page, with some room (see globals.css). */
const OPENING_MS = 700;

/** The name that a card and the page behind it share while one becomes the other. */
const NAME = "opening";

let pressed: { going: "open" | "back"; from: string } | undefined;
let named: HTMLElement[] = [];
/** The address of the page that was put there last. */
let here: string | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function forget() {
  clearTimeout(timer);
  for (const element of named) {
    element.style.viewTransitionName = "";
    delete element.dataset.opening;
  }
  named = [];
}

function name(element: HTMLElement, as: "card" | "page") {
  element.style.viewTransitionName = NAME;
  element.dataset.opening = as;
  named.push(element);
}

/** Next.js keeps the pages that someone left, but hides them. */
const isShown = (element: Element) => element.getClientRects().length > 0;

/** Not the one that React names itself, which is around it. */
const shownPage = () =>
  [...document.querySelectorAll<HTMLElement>("[data-page]")].find(isShown);

/** Cards further down come into view only after the page has moved. */
function onFirstScreen(card: Element) {
  const { top, bottom } = card.getBoundingClientRect();
  return bottom + scrollY > 0 && top + scrollY < innerHeight;
}

/** The card on this page that leads to the address that someone came from. */
function cardTo(address: string) {
  const links = [
    ...document.querySelectorAll<HTMLAnchorElement>(
      "a[data-card], [data-card] a[href]",
    ),
  ].filter((link) => isShown(link) && onFirstScreen(link));
  const path = address.split("?")[0];
  const link =
    links.find(({ pathname, search }) => pathname + search === address) ??
    links.find(({ pathname }) => pathname === path);
  return link?.closest<HTMLElement>("[data-card]");
}

/**
 * Remembers which card was pressed, just before Next.js opens its page. Whether
 * the page will grow out of that card.
 */
export function noteOpening(link: HTMLAnchorElement, going: string) {
  forget();
  pressed = undefined;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const from = location.pathname + location.search;
  if (going === "forward") {
    const card = link.closest<HTMLElement>("[data-card]");
    if (!card) return false;
    pressed = { going: "open", from };
    name(card, "card");
    return true;
  }
  const page = going === "back" && shownPage();
  if (page) {
    pressed = { going: "back", from };
    name(page, "page");
  }
  return false;
}

/** Gives the page that was just put there its part, before the browser looks at it. */
function arrive() {
  const address = location.pathname + location.search;
  // The page that was loading has moved in already. Nothing moves again when the
  // real one takes its place, because everything would wait for that.
  if (address === here && !pressed)
    document.documentElement.dataset.going = "arrived";
  here = address;
  if (!pressed) return;
  const { going, from } = pressed;
  // Not there yet, for example because only a part of the old page changed.
  if (address === from && going === "open") return;
  pressed = undefined;
  if (going === "open") {
    const page = shownPage();
    if (page) name(page, "page");
  } else {
    const card = cardTo(from);
    if (card) {
      name(card, "card");
      document.documentElement.dataset.going = "shut";
    }
  }
  clearTimeout(timer);
  timer = setTimeout(forget, OPENING_MS);
}

/** Goes in every page, so that it can grow out of a card, or shrink back into one. */
export function Opening() {
  useLayoutEffect(arrive, []);
  return null;
}
