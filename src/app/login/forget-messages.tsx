"use client";

import { useEffect } from "react";
import { forgetOutboxes } from "@/lib/messages/outbox";

/** Whoever signs in next must not find what someone was writing in the chat. */
export function ForgetMessages() {
  useEffect(forgetOutboxes, []);
  return null;
}
