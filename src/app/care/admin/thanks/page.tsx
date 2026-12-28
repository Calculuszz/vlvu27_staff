import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { sticker } from "@/components/ui";
import { countThanks, listReportedThanks } from "@/lib/thanks/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";

import { ThanksBoard } from "./board";

export const metadata: Metadata = { title: "ดูแลคำขอบคุณ | Vid Luv Vid U" };

function Header() {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        คำขอบคุณ
      </h1>
      <p>เห็นจำนวนรวม และเฉพาะข้อความที่ถูกรายงาน</p>
    </header>
  );
}

async function Thanks() {
  if (!(await hasRole("care_admin", "/care/admin/thanks"))) return <NoAccess />;
  const [total, items] = await Promise.all([
    countThanks(),
    listReportedThanks(),
  ]);
  return (
    <>
      <Header />
      <div className="mt-5 grid items-start gap-x-5 gap-y-6 xl:grid-cols-[314px_minmax(0,1fr)]">
        <section className="relative max-w-[314px] -rotate-2 px-9 pt-8 pb-7 surface-paper-blush max-xl:ml-3">
          <Image
            src="/heart-small.png"
            alt=""
            width={84}
            height={78}
            className={`${sticker} absolute -top-5 -left-4 -rotate-12`}
          />
          <h2 className="pl-14 font-medium">ส่งถึงกันแล้ว</h2>
          <p>
            <span className="block py-3 font-head text-[92px] leading-[96px]">
              {total.toLocaleString("en")}
            </span>
            ข้อความตั้งแต่เริ่มโครงการ
          </p>
        </section>
        <ThanksBoard items={items} />
      </div>
    </>
  );
}

export default function ThanksAdminPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        </>
      }
    >
      <Thanks />
    </Suspense>
  );
}
