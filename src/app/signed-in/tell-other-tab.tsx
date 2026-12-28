"use client";

import { useEffect } from "react";
import { signedInChannel } from "@/lib/staff/messages";

export function TellOtherTab() {
  useEffect(() => {
    const channel = new BroadcastChannel(signedInChannel);
    channel.postMessage("signed-in");
    channel.close();
    // Browsers may refuse this, so the page also says what to do.
    close();
  }, []);
  return null;
}
