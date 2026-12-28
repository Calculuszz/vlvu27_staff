import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupportReady } from "@/lib/support/data";
import {
  getSupportDuty,
  listSupportRequests,
  listSupportViews,
} from "@/lib/support/desk";
import { SupportDesk } from "./desk";

export const metadata: Metadata = {
  title: "จัดการคำขอคุยกับ HR | Vid Luv Vid U",
};

function Header() {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        คำขอคุยกับ <span className="font-head font-normal">HR</span>
      </h1>
      <p>เห็นเฉพาะ HR 2 คนที่รับเรื่อง และระบบบันทึกทุกครั้งที่มีคนเปิดดู</p>
    </header>
  );
}

async function Requests() {
  if (!(await getSupportDuty())) {
    return (
      <div className="max-w-xl p-7 surface-paper">
        <h1 className="text-[28px] leading-[44px] font-bold">
          หน้านี้สำหรับ HR ที่รับเรื่อง
        </h1>
        <p>มีแค่ HR คนหลักกับคนสำรองที่เปิดได้ ผู้ดูแลคนอื่นก็ไม่เห็นคำขอ</p>
      </div>
    );
  }
  const [requests, views, ready] = await Promise.all([
    listSupportRequests(),
    listSupportViews(),
    isSupportReady(),
  ]);
  return (
    <>
      <Header />
      {!ready && (
        <p className="mt-5 max-w-3xl px-7 py-5 surface-paper-blush">
          ยังตั้งผู้รับเรื่องไม่ครบ 2 คน ตอนนี้ Staff จึงส่งคำขอใหม่ไม่ได้
        </p>
      )}
      <SupportDesk requests={requests} views={views} />
    </>
  );
}

export default function SupportAdminPage() {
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
      <Requests />
    </Suspense>
  );
}
