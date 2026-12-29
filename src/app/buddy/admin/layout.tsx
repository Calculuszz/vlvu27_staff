import { Paper } from "@/components/ui";
import { AdminNav } from "../../admin-nav";
import { buddyAdmin } from "../../admin-pages";
import { AdminShell } from "../../admin-shell";

export default function BuddyAdminLayout({
  children,
}: LayoutProps<"/buddy/admin">) {
  return (
    <Paper system="buddy">
      <AdminShell
        title={<span className="font-head">Buddy–Budder</span>}
        nav={<AdminNav {...buddyAdmin} />}
      >
        {children}
      </AdminShell>
    </Paper>
  );
}
