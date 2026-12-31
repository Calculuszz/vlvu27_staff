"use client";

import { useEffect } from "react";
import { forgetPoints } from "@/components/rolling";
import { forgetOutboxes } from "@/lib/messages/outbox";

/** Whoever signs in next must not find what someone was writing in the chat, or their points. */
export function ForgetMessages() {
  useEffect(() => {
    forgetOutboxes();
    forgetPoints();
  }, []);
  return null;
}
