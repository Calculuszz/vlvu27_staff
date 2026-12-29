"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense } from "react";

type AdminNavProps = {
  label: string;
  /** Where the pages of this system start, such as "/care/admin". */
  base: string;
  pages: { segment: string; name: string }[];
  /** Links that only some people see. */
  children?: React.ReactNode;
};

const linkClass = "flex min-h-12 items-center px-5 font-semibold";

function Links({
  current,
  label,
  base,
  pages,
  children,
}: AdminNavProps & { current: string | null }) {
  return (
    <nav
      aria-label={label}
      className="mt-2 flex flex-wrap lg:flex-col lg:flex-nowrap"
    >
      {pages.map(({ segment, name }) => (
        <Link
          key={segment}
          href={`${base}/${segment}`}
          aria-current={segment === current ? "page" : undefined}
          className={
            segment === current
              ? "flex min-h-[50px] items-center px-5 font-bold surface-label-main"
              : `${linkClass} hover:underline`
          }
        >
          {name}
        </Link>
      ))}
      {children}
      <Link href="/admin" className={`${linkClass} hover:underline lg:mt-5`}>
        เมนูผู้ดูแลทั้งหมด
      </Link>
      <Link href="/" className={`${linkClass} hover:underline`}>
        กลับไปหน้า Staff
      </Link>
    </nav>
  );
}

function CurrentLinks(props: AdminNavProps) {
  return <Links {...props} current={useSelectedLayoutSegment()} />;
}

/** The menu of an AdminShell. */
export function AdminNav({ children, ...props }: AdminNavProps) {
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense fallback={<Links {...props} current={null} />}>
      <CurrentLinks {...props}>{children}</CurrentLinks>
    </Suspense>
  );
}
