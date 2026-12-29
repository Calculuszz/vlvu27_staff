import { AdminShell } from "../../admin-shell";

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
