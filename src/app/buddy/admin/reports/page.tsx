import type { Metadata } from "next";
import { Suspense } from "react";
import { listReports } from "@/lib/message-reports/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { ReportBoard } from "./board";

export const metadata: Metadata = {
  title: "ข้อความที่ถูกรายงาน | Vid Luv Vid U",
};

function Header() {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        ข้อความที่ถูกรายงาน
      </h1>
      <p>เห็นเฉพาะข้อความที่มีคนกดรายงาน</p>
    </header>
  );
}

async function Reports() {
  if (!(await hasRole("buddy_admin", "/buddy/admin/reports")))
    return <NoAccess />;
  const items = await listReports();
  return (
    <>
      <Header />
      <ReportBoard items={items} />
    </>
  );
}

export default function ReportsAdminPage() {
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
      <Reports />
    </Suspense>
  );
}
