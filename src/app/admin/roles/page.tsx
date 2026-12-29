import type { Metadata } from "next";
import { Suspense } from "react";
import { listRoleHolders } from "@/lib/staff/admin";
import { isAdmin } from "@/lib/staff/roles";
import { NoAccess } from "../../admin-shell";
import { RolesBoard } from "./board";

export const metadata: Metadata = { title: "สิทธิ์ผู้ดูแล | Vid Luv Vid U" };

const header = (
  <header>
    <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
      สิทธิ์ผู้ดูแล
    </h1>
    <p>ผู้ดูแลเปิดหน้าผู้ดูแลได้ทุกหน้า ยกเว้นคำขอคุยกับ HR และการลบข้อมูล ซึ่งกำหนดเป็นรายคน</p>
  </header>
);

async function Roles() {
  if (!(await isAdmin("/admin/roles"))) {
    return <NoAccess />;
  }
  return <RolesBoard header={header} people={await listRoleHolders()} />;
}

export default function RolesPage() {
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
      <Roles />
    </Suspense>
  );
}
