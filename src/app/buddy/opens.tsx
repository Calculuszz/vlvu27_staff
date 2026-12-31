"use client";

import { useLayoutEffect } from "react";
import type { Opens } from "@/lib/partner/schema";

const KEY = "buddy opens";

/**
 * Runs before anything is painted, so that /buddy also loads in the right shape
 * when it is the first page. That is why it is text, see layout.tsx.
 */
export const buddyOpens = `try{var o=localStorage.getItem("${KEY}");if(o)document.documentElement.dataset.buddy=o}catch(e){}`;

/**
 * While /buddy loads it shows the parts for this (globals.css). Without an alias it
 * is neither, because then the page is on its way to somewhere else.
 */
export function rememberOpens(opens?: Opens) {
  const { dataset } = document.documentElement;
  if (opens) dataset.buddy = opens;
  else delete dataset.buddy;
  try {
    if (opens) localStorage.setItem(KEY, opens);
    else localStorage.removeItem(KEY);
  } catch {
    // Then it is only known until the page is loaded again.
  }
}

export function RememberOpens({ opens }: { opens?: Opens }) {
  useLayoutEffect(() => rememberOpens(opens), [opens]);
  return null;
}
