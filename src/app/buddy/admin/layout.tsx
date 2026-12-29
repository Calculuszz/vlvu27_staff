import { Paper } from "@/components/ui";
import { AdminNav } from "../../admin-nav";
import { AdminShell } from "../../admin-shell";

const pages = [
  { segment: "pairs", name: "คู่" },
  { segment: "missions", name: "ภารกิจ" },
  { segment: "participation", name: "การเข้าร่วม" },
  { segment: "reports", name: "ข้อความที่ถูกรายงาน" },
  { segment: "announcements", name: "ประกาศ" },
  { segment: "clips", name: "Vid Love Tok" },
  { segment: "staff", name: "รายชื่อ Staff" },
];

export default function BuddyAdminLayout({
  children,
}: LayoutProps<"/buddy/admin">) {
  return (
    <Paper system="buddy">
      <AdminShell
        title={<span className="font-head">Buddy–Budder</span>}
        nav={
          <AdminNav
            label="Buddy–Budder Admin"
            base="/buddy/admin"
            pages={pages}
          />
        }
      >
        {children}
      </AdminShell>
    </Paper>
  );
}
