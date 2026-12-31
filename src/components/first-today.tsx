"use client";

import { useLayoutEffect } from "react";

const KEY = "opened on";
/** When the last sticker is on. After that they move like on any other day. */
const STUCK_MS = 3_200;

/**
 * Runs before anything is painted, or the page would flash without its stickers
 * later. That is why it is text, see layout.tsx.
 */
export const firstToday = `try{if(location.pathname==="/"){var d=new Date().toDateString();if(localStorage.getItem("${KEY}")!==d){localStorage.setItem("${KEY}",d);document.documentElement.dataset.firstToday=""}}}catch(e){}`;

/** The first time each day, the stickers and tape go on the front page one by one. */
export function FirstToday() {
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    try {
      const today = new Date().toDateString();
      // Not when the text above has done it, but when another page came first.
      if (localStorage.getItem(KEY) !== today) {
        localStorage.setItem(KEY, today);
        dataset.firstToday = "";
      }
    } catch {
      // Then it is like any other day.
    }
    if (!("firstToday" in dataset)) return;
    const timer = setTimeout(() => delete dataset.firstToday, STUCK_MS);
    return () => {
      clearTimeout(timer);
      delete dataset.firstToday;
    };
  }, []);
  return null;
}

/** For when someone signs out. */
export function forgetToday() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Then nothing was kept there either.
  }
}
