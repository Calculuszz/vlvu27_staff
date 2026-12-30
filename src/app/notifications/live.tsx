"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { wordsOf } from "@/lib/notifications/schema";
import {
  closeSlip,
  refreshNotifications,
  useNotifications,
} from "@/lib/notifications/store";
import { createClient } from "@/lib/supabase/client";
import { Picture } from "./pictures";

/** How often to ask while Realtime does not work. */
const POLL_MS = 60_000;
/** The list still has it after that. */
const SHOW_MS = 10_000;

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
  const words = slip && wordsOf(slip);

  useEffect(() => {
    if (!slip) return;
    const timer = setTimeout(closeSlip, SHOW_MS);
    return () => clearTimeout(timer);
  }, [slip]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[72px] z-30 mx-auto max-w-[480px] px-2.5"
    >
      {/* The list is already about the same. */}
      {on && words && path !== "/notifications" && (
        <div
          key={`${slip.id} ${slip.happened_at}`}
          className="pointer-events-auto grid grid-cols-[minmax(0,1fr)_48px] items-center pr-1.5 surface-paper motion-safe:animate-slip-in"
        >
          <Link
            href={words.href}
            onClick={closeSlip}
            className="grid min-h-[88px] grid-cols-[76px_minmax(0,1fr)] items-center gap-3 py-3 pl-3.5"
          >
            <Picture kind={slip.kind} className="justify-self-center" />
            <span className="min-w-0">
              <b className="line-clamp-2 text-lg leading-[27px] wrap-anywhere">
                {words.title}
              </b>
              <span className="block text-[15px] leading-[23px]">
                {words.invitation}
              </span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="ปิดแจ้งเตือนนี้"
            className="grid size-12 place-items-center rounded-control"
            onClick={closeSlip}
          >
            <Image src="/icons/x.svg" alt="" width={22} height={22} />
          </button>
        </div>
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
