"use client";

import { useEffect } from "react";
import { openEvent } from "./actions";

/**
 * Remembers that the visitor has opened this event. In the browser, so that a page
 * which was only loaded in advance does not count.
 */
export function Opened({ id }: { id: string }) {
  useEffect(() => {
    openEvent(id).catch(() => {});
  }, [id]);
  return null;
}
