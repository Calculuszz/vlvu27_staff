import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { isAdmin } from "@/lib/staff/roles";
import { buddyAdmin, careAdmin, systemAdmin } from "../admin-pages";
import { NoAccess } from "../admin-shell";

export const metadata: Metadata = { title: "หน้าผู้ดูแล | Vid Luv Vid U" };

async function Menu() {
  if (!(await isAdmin("/admin"))) return <NoAccess />;
  return (
    <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {[buddyAdmin, careAdmin, systemAdmin].map(({ label, base, pages }) => (
        <section
          key={base}
          aria-labelledby={`menu-${base}`}
          className="px-6 py-6 surface-paper"
        >
          <h2 id={`menu-${base}`} className="text-[21px] leading-8 font-bold">
            {label}
          </h2>
          <ul className="mt-1">
            {pages.map(({ segment, name }) => (
              <li key={segment} className="border-b border-line last:border-0">
                <Link
                  href={`${base}/${segment}`}
                  className="flex min-h-12 items-center font-semibold hover:underline"
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function AdminPage() {
  return (
    <>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        หน้าผู้ดูแล
      </h1>
      <Suspense
        fallback={
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        }
      >
        <Menu />
      </Suspense>
    </>
  );
}
