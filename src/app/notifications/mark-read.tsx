"use client";

import { useEffect } from "react";
import { markRead, putInView } from "@/lib/notifications/store";

/**
 * Takes what is on the screen out of what is new. In the browser, so that a page
 * which was only loaded in advance does not count, nor one in another tab.
 */
export function useRead(ids: string[], until?: string) {
  const key = ids.join();
  useEffect(() => {
    if (!key) return;
    const shown = key.split(",");
    const leave = putInView(shown);
    const read = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", read);
      markRead(shown, until).catch(() => {});
    };
    document.addEventListener("visibilitychange", read);
    read();
    return () => {
      leave();
      document.removeEventListener("visibilitychange", read);
    };
  }, [key, until]);
}

export function MarkRead({ ids }: { ids: string[] }) {
  useRead(ids);
  return null;
}
