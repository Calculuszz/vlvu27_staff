import type { Metadata } from "next";
import { Suspense } from "react";
import { listDepartments, listStaff } from "@/lib/staff/admin";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { StaffBoard } from "./board";

export const metadata: Metadata = { title: "รายชื่อ Staff | Vid Luv Vid U" };

async function Staff() {
  const mayOpen = await hasRole(
    ["buddy_admin", "system_admin"],
    "/buddy/admin/staff",
  );
  if (!mayOpen) return <NoAccess />;
  const [people, departments] = await Promise.all([
    listStaff(),
    listDepartments(),
  ]);
  return <StaffBoard people={people} departments={departments} />;
}

export default function StaffPage() {
  return (
    <Suspense fallback={<p role="status">กำลังโหลด…</p>}>
      <Staff />
    </Suspense>
  );
}
