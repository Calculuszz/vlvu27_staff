import type { Metadata } from "next";
import { Suspense } from "react";
import { listRoleHolders } from "@/lib/staff/admin";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../admin-shell";
import { RolesBoard } from "./board";

export const metadata: Metadata = { title: "สิทธิ์ผู้ใช้ | Vid Luv Vid U" };

const header = (
  <header>
    <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
      สิทธิ์ผู้ใช้
    </h1>
    <p>แต่ละบทบาทเห็นเฉพาะงานของตัวเอง</p>
  </header>
);

async function Roles() {
  if (!(await hasRole("system_admin", "/admin/roles"))) {
    return <NoAccess>ถ้าควรเข้าได้ ให้ผู้ดูแลระบบหลักเพิ่มสิทธิ์ให้</NoAccess>;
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
