import { AdminShell } from "../admin-shell";

export default function SystemAdminLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
