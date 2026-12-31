"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import {
  closeSlip,
  refreshNotifications,
  useNotifications,
} from "@/lib/notifications/store";
import { createClient } from "@/lib/supabase/client";
import { Slip } from "./slip";

/** How often to ask while Realtime does not work. */
const POLL_MS = 60_000;

/**
 * Not for admins at work, and never in Mental Health: a request that names the
 * person must not come next to an anonymous one.
 */
const hasNotifications = (path: string) =>
  /^\/($|(buddy|news|notifications|profile)(\/|$))/.test(path) &&
  !/^\/buddy\/(admin|setup)(\/|$)/.test(path);

/** Asks for what is new, again whenever the database says that there is more. */
function useLive(path: string) {
  const on = hasNotifications(path);
  useEffect(() => {
    if (on) void refreshNotifications();
  }, [on, path]);

  useEffect(() => {
    if (!on) return;
    const supabase = createClient();
    let live = false;
    let left = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function listen() {
      const { data } = await supabase.auth.getSession();
      const person = data.session?.user.id;
      if (left || !person) return;
      await supabase.realtime.setAuth();
      if (left) return;
      // Private, so the database checks that this is the channel of the visitor.
      channel = supabase.channel(`person:${person}`, {
        config: { private: true },
      });
      channel
        .on("broadcast", { event: "new" }, () => void refreshNotifications())
        .subscribe((status) => {
          live = status === "SUBSCRIBED";
          // Something may have come in while nobody was listening.
          if (live) void refreshNotifications();
        });
    }
    // Without Realtime the page still asks now and then.
    listen().catch(() => {});

    const poll = setInterval(() => {
      if (!live && !document.hidden) void refreshNotifications();
    }, POLL_MS);
    const back = () => {
      if (!document.hidden) void refreshNotifications();
    };
    document.addEventListener("visibilitychange", back);
    addEventListener("online", back);
    return () => {
      left = true;
      clearInterval(poll);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("online", back);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [on]);
  return on;
}

function Live() {
  const path = usePathname();
  const on = useLive(path);
  const slip = useNotifications()?.slip;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[72px] z-30 mx-auto max-w-[480px] px-2.5"
    >
      {/* The list is already about the same. */}
      {on && slip && path !== "/notifications" && (
        <Slip
          key={`${slip.id} ${slip.happened_at}`}
          item={slip}
          onClose={closeSlip}
        />
      )}
    </div>
  );
}

/** Keeps the numbers up to date, and drops in a slip when something is new. */
export function LiveNotifications() {
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense>
      <Live />
    </Suspense>
  );
}
