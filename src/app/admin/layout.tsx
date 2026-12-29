import { Paper } from "@/components/ui";
import { AdminNav } from "../admin-nav";
import { systemAdmin } from "../admin-pages";
import { AdminShell } from "../admin-shell";

/** The menu of all admin pages, and what belongs to neither system. */
export default function SystemAdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Paper system="main">
      <AdminShell
        title={<span className="font-bold">ผู้ดูแล</span>}
        nav={<AdminNav {...systemAdmin} />}
      >
        {children}
      </AdminShell>
    </Paper>
  );
}
