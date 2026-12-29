import { AdminShell } from "../../admin-shell";

export default function BuddyAdminLayout({
  children,
}: LayoutProps<"/buddy/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
