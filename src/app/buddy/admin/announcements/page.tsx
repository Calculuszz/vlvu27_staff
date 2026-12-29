import type { Metadata } from "next";
import { Suspense } from "react";
import { listAnnouncements } from "@/lib/announcements/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { AnnouncementsBoard } from "./board";

export const metadata: Metadata = { title: "ลงประกาศ | Vid Luv Vid U" };

const header = (
  <header className="min-w-0">
    <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
      ลงประกาศ
    </h1>
    <p className="leading-7">
      เมื่อ HR แจ้งกิจกรรม onsite ให้ลงที่นี่ แล้วเพจเจอร์ใน Overview จะเปลี่ยนตาม
    </p>
  </header>
);

async function Announcements() {
  if (!(await hasRole("buddy_admin", "/buddy/admin/announcements")))
    return <NoAccess />;
  return (
    <AnnouncementsBoard header={header} items={await listAnnouncements()} />
  );
}

export default function AnnouncementsAdminPage() {
  return (
    <Suspense
      fallback={
        <>
          {header}
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        </>
      }
    >
      <Announcements />
    </Suspense>
  );
}
