"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use, useState } from "react";
import { AdminIcon } from "./admin-icon";
import { adminSections, type Duty, isAt } from "./admin-pages";

type NavProps = {
  /** What waits on a page, by its address. */
  counts?: Record<string, number>;
  duties?: Duty[];
};

function Count({ children }: { children: number }) {
  if (children === 0) return null;
  return (
    <span className="grid h-[26px] min-w-[26px] shrink-0 place-items-center rounded-full bg-danger px-[7px] text-sm leading-none font-bold text-white">
      <span className="sr-only">รอจัดการ </span>
      {children}
    </span>
  );
}

const row = "flex min-h-[50px] items-center gap-3 px-3.5";

type Counts = Promise<Record<string, number>>;

/** Comes later than the menu, so that waiting for it never closes the menu. */
function SectionCount({ counts, hrefs }: { counts: Counts; hrefs: string[] }) {
  const all = use(counts);
  return (
    <Count>{hrefs.reduce((sum, href) => sum + (all[href] ?? 0), 0)}</Count>
  );
}

type MenuProps = { counts: Counts };

function MenuLinks({ path, counts }: MenuProps & { path: string | null }) {
  const [openAt, setOpenAt] = useState<string | null>(null);
  // Going to another page closes the menu.
  const open = openAt !== null && openAt === path;
  return (
    <>
      <div className="flex items-center gap-3 lg:px-2">
        <Image
          src="/logo.png"
          alt="Vid Luv Vid U"
          width={113}
          height={116}
          priority
          className="h-auto w-11 lg:w-[60px]"
        />
        <p className="text-[21px] leading-8 font-bold">ผู้ดูแล</p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="admin-menu"
          className="ml-auto flex min-h-12 items-center gap-2 px-2 font-bold lg:hidden"
          onClick={() => setOpenAt(open ? null : path)}
        >
          <AdminIcon name={open ? "close" : "open"} />
          {open ? "ปิด" : "เมนู"}
        </button>
      </div>
      <nav
        id="admin-menu"
        aria-label="เมนูผู้ดูแล"
        className={`mt-3 flex-col gap-1 lg:mt-5 lg:flex lg:flex-1 ${open ? "flex" : "hidden"}`}
      >
        {adminSections.map(({ id, name, pages }) => {
          const current =
            path !== null && pages.some((page) => isAt(path, page.href));
          return (
            <Link
              key={id}
              href={pages[0].href}
              aria-current={current ? "true" : undefined}
              className={`${row} ${current ? "font-bold surface-label-main" : "rounded-control border border-transparent font-semibold hover:bg-accent-soft"}`}
              onClick={() => setOpenAt(null)}
            >
              <AdminIcon name={id} />
              <span className="flex-1">{name}</span>
              <Suspense>
                <SectionCount
                  counts={counts}
                  hrefs={pages.map(({ href }) => href)}
                />
              </Suspense>
            </Link>
          );
        })}
        <div className="mt-auto border-t-2 border-line pt-3">
          <Link
            href="/"
            className={`${row} rounded-control font-semibold hover:bg-accent-soft`}
          >
            <AdminIcon name="back" />
            กลับไปหน้า Staff
          </Link>
        </div>
      </nav>
    </>
  );
}

function CurrentMenu(props: MenuProps) {
  return <MenuLinks {...props} path={usePathname()} />;
}

/** The menu on the left of every admin page, or behind a button on a phone. */
export function AdminMenu(props: MenuProps) {
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense fallback={<MenuLinks {...props} path={null} />}>
      <CurrentMenu {...props} />
    </Suspense>
  );
}

function CurrentTabs({ counts = {}, duties = [] }: NavProps) {
  const path = usePathname();
  const section = adminSections.find(({ pages }) =>
    pages.some(({ href }) => isAt(path, href)),
  );
  const pages =
    section?.pages.filter(({ duty }) => !duty || duties.includes(duty)) ?? [];
  if (!section || section.pages.length === 1) return null;
  return (
    <nav
      aria-label={section.name}
      className="mb-5 flex flex-wrap gap-x-1 border-b-2 border-line group-has-data-no-access:hidden"
    >
      {pages.map(({ href, name }) => {
        const current = isAt(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className={`flex min-h-[52px] min-w-11 items-center justify-center gap-2 px-3 pt-2 pb-3 leading-6 sm:px-4 ${
              current
                ? "bg-[url(/textures/crayon-underline.png)] bg-size-[calc(100%-16px)_10px] bg-position-[center_bottom_2px] bg-no-repeat font-bold"
                : "font-semibold hover:bg-accent-soft"
            }`}
          >
            {name}
            <Count>{counts[href] ?? 0}</Count>
          </Link>
        );
      })}
    </nav>
  );
}

/** The pages of the section that is open. */
export function AdminTabs(props: NavProps) {
  return (
    <Suspense fallback={<div className="mb-5 h-[54px]" />}>
      <CurrentTabs {...props} />
    </Suspense>
  );
}
