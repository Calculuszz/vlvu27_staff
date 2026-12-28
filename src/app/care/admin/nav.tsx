"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense } from "react";

const linkClass = "flex min-h-12 items-center px-5 font-semibold";
const pages = [
  { segment: "surveys", name: "แบบสอบถาม" },
  { segment: "results", name: "ผลสรุป" },
  { segment: "feedback", name: "ความเห็นนิรนาม" },
  { segment: "support", name: "คำขอคุยกับ HR" },
  { segment: "data-questions", name: "คำถามเรื่องข้อมูล" },
  { segment: "thanks", name: "คำขอบคุณ" },
  { segment: "changes", name: "You Said, We Did" },
];

function Links({
  current,
  children,
}: {
  current: string | null;
  children: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Mental Health Admin"
      className="mt-2 flex flex-wrap lg:flex-col lg:flex-nowrap"
    >
      {pages.map(({ segment, name }) => (
        <Link
          key={segment}
          href={`/care/admin/${segment}`}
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
      <Link href="/" className={`${linkClass} hover:underline lg:mt-5`}>
        กลับไปหน้า Staff
      </Link>
    </nav>
  );
}

function CurrentLinks({ children }: { children: React.ReactNode }) {
  return <Links current={useSelectedLayoutSegment()}>{children}</Links>;
}

/** The children are links that only some people see. */
export function AdminNav({ children }: { children: React.ReactNode }) {
  // The address is only known once a page with an ID is requested.
  return (
    <Suspense fallback={<Links current={null}>{null}</Links>}>
      <CurrentLinks>{children}</CurrentLinks>
    </Suspense>
  );
}
