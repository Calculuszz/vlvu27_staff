import { AdminShell } from "../../admin-shell";
import { AdminNav } from "./nav";

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
  return (
    <AdminShell
      title={<span className="font-head">Mental Health</span>}
      nav={<AdminNav />}
    >
      {children}
    </AdminShell>
  );
}
