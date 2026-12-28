"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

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
  return (
    // Sticky, not fixed: it keeps its own place at the end of the page, so it
    // never covers the button at the bottom of a form.
    <nav
      aria-label={label}
      className="sticky bottom-0 z-10 mt-auto bg-[url(/textures/sheet-top.png)] bg-size-[100%_40px] bg-no-repeat pb-[env(safe-area-inset-bottom)] before:absolute before:inset-x-0 before:top-9 before:bottom-0 before:-z-10 before:bg-[#fffdf8]"
    >
      <ul className="mx-auto flex max-w-[480px] items-end px-1 pt-3 pb-1.5">
        {tabs.map((tab) => {
          const on = tab === current;
          const { src, width, height } = tab.picture;
          return (
            <li key={tab.href} className="min-w-0 flex-1">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className="flex min-h-11 flex-col items-center text-sm leading-[22px]"
              >
                <span className="grid h-[42px] w-11 place-items-center">
                  <Image
                    src={src}
                    alt=""
                    width={width}
                    height={height}
                    className={`h-auto drop-shadow-[0_2px_2px_#3a223047] ${on ? "w-12 max-w-none -translate-y-1 -rotate-5" : "w-10"}`}
                  />
                </span>
                <span
                  className={
                    on
                      ? "min-w-16 bg-[url(/textures/crayon-underline.png)] bg-size-[100%_4.4px] bg-bottom bg-no-repeat px-1 pb-1.5 text-center font-bold"
                      : "px-1 pb-1.5"
                  }
                >
                  {tab.label}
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

/**
 * The menu at the bottom of Buddy–Budder. Pass it to `BuddyPage` as `tabs`. No
 * page uses it yet.
 * @public
 */
export function TabBar(props: { label: string; tabs: Tab[] }) {
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense fallback={<Tabs {...props} pathname={null} />}>
      <CurrentTabs {...props} />
    </Suspense>
  );
}
