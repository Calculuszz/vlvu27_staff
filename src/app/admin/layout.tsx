import { Paper } from "@/components/ui";
import { AdminNav } from "../admin-nav";
import { AdminShell } from "../admin-shell";

const pages = [
  { segment: "roles", name: "สิทธิ์ผู้ใช้" },
  { segment: "deletion", name: "ลบข้อมูล" },
];

/** What only the main system admin and the head of HR use. */
export default function SystemAdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Paper system="main">
      <AdminShell
        title={<span className="font-bold">ผู้ดูแลระบบหลัก</span>}
        nav={<AdminNav label="ผู้ดูแลระบบหลัก" base="/admin" pages={pages} />}
      >
        {children}
      </AdminShell>
    </Paper>
  );
}
