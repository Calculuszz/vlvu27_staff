"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useLayoutEffect, useRef } from "react";

type Tab = {
  href: string;
  label: string;
  picture: { src: string; width: number; height: number };
};

/** The address belongs to the longest link it starts with, so home is not always on. */
function currentTab(tabs: Tab[], pathname: string | null) {
  return tabs
    .filter(({ href }) => pathname === href || pathname?.startsWith(`${href}/`))
    .toSorted((a, b) => b.href.length - a.href.length)[0];
}

const POP = 400;
let popped = { href: "", at: 0 };

/**
 * Pops the picture of a tab that was just chosen. The bar is made anew when the
 * page behind it has loaded, so that one carries on where the first one was.
 */
function usePop(href?: string) {
  const picture = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    if (!href || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const now = performance.now();
    if (popped.href !== href) popped = { href, at: now };
    const since = now - popped.at;
    if (since >= POP) return;
    const pop = picture.current?.animate(
      { scale: ["0.4", "1.25", "1"] },
      { duration: POP, easing: "ease-out" },
    );
    if (pop) pop.currentTime = since;
  }, [href]);
  return picture;
}

function Tabs({
  label,
  tabs,
  pathname,
}: {
  label: string;
  tabs: Tab[];
  pathname: string | null;
}) {
  const current = currentTab(tabs, pathname);
  const picture = usePop(current?.href);
  return (
    // Sticky, not fixed: it keeps its own place at the end of the page, so it
    // never covers the button at the bottom of a form.
    <nav
      aria-label={label}
      className="sticky bottom-0 z-10 mt-auto bg-[url(/textures/sheet-top.png)] bg-size-[100%_40px] bg-no-repeat pb-[env(safe-area-inset-bottom)] [view-transition-name:tab-bar] before:absolute before:inset-x-0 before:top-9 before:bottom-0 before:-z-10 before:bg-[#fffdf8]"
    >
      <ul className="mx-auto flex max-w-[480px] items-end px-1 pt-[22px] pb-1.5 tablet:max-w-[640px] short:pt-4 short:pb-0">
        {tabs.map((tab) => {
          const on = tab === current;
          const { src, width, height } = tab.picture;
          return (
            <li key={tab.href} className="min-w-0 flex-1">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className="flex min-h-11 flex-col items-center text-sm leading-[22px] short:flex-row short:justify-center"
              >
                <span className="grid h-[42px] w-11 place-items-center short:h-8 short:scale-75">
                  <Image
                    ref={on ? picture : undefined}
                    src={src}
                    alt=""
                    width={width}
                    height={height}
                    className={`h-auto drop-shadow-[0_2px_2px_#3a223047] ${on ? "w-12 max-w-none -translate-y-2 -rotate-5" : "w-10"}`}
                  />
                </span>
                <span
                  className={`relative px-1 pb-1.5 ${on ? "min-w-16 text-center font-bold" : ""}`}
                >
                  {tab.label}
                  {on && (
                    // Named, so that it slides over from the last tab.
                    <span className="absolute inset-x-0 bottom-0 h-[4.4px] bg-[url(/textures/crayon-underline.png)] bg-size-[100%_100%] [view-transition-name:tab-mark]" />
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function CurrentTabs(props: { label: string; tabs: Tab[] }) {
  return <Tabs {...props} pathname={usePathname()} />;
}

/** The menu at the bottom of Buddy&Budder. Pass it to `BuddyPage` as `tabs`. */
export function TabBar({
  at,
  ...props
}: {
  label: string;
  tabs: Tab[];
  /** In place of the address of the page. */
  at?: string;
}) {
  if (at) return <Tabs {...props} pathname={at} />;
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense fallback={<Tabs {...props} pathname={null} />}>
      <CurrentTabs {...props} />
    </Suspense>
  );
}
