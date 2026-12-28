import type { Metadata } from "next";
import { Suspense } from "react";
import { listFeedback } from "@/lib/feedback/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";

import { FeedbackBoard } from "./board";

export const metadata: Metadata = {
  title: "จัดการความเห็นนิรนาม | Vid Luv Vid U",
};

function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        ความเห็นนิรนาม
      </h1>
      <p>ไม่มีชื่อ อีเมล หรือเวลาส่ง แม้แต่ผู้ดูแลก็ไม่เห็น</p>
      {children}
    </header>
  );
}

async function Feedback() {
  if (!(await hasRole("care_admin", "/care/admin/feedback")))
    return <NoAccess />;
  const items = await listFeedback();
  const unread = items.filter((item) => item.status === "new").length;

  if (items.length === 0) {
    return (
      <>
        <Header />
        <p className="mt-5 max-w-3xl p-7 surface-paper">
          ยังไม่มีความเห็น เมื่อมีคนหย่อนลงกล่อง ข้อความจะขึ้นที่นี่
        </p>
      </>
    );
  }
  return (
    <>
      <Header>
        <p className="text-sm leading-[22px] text-ink-muted">
          ทั้งหมด {items.length} ข้อความ ยังไม่อ่าน {unread}
        </p>
      </Header>
      <FeedbackBoard items={items} />
      <p className="mt-8 text-sm leading-[22px] text-ink-muted">
        ข้อความที่ยังไม่อ่านอยู่บนสุด ในแต่ละสถานะเรียงแบบสุ่ม ไม่ได้เรียงตามเวลาที่ส่ง
      </p>
    </>
  );
}

export default function FeedbackAdminPage() {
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
      <Feedback />
    </Suspense>
  );
}
