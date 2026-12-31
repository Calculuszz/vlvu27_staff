"use client";

import { useEffect } from "react";
import { forgetToday } from "@/components/first-today";
import { forgetPoints } from "@/components/rolling";
import { rememberOpens } from "../buddy/opens";
import { forgetOutboxes } from "@/lib/messages/outbox";

/** Whoever signs in next must not find what someone was writing in the chat, or their points. */
export function ForgetMessages() {
  useEffect(() => {
    forgetOutboxes();
    forgetPoints();
    forgetToday();
    rememberOpens();
  }, []);
  return null;
}
