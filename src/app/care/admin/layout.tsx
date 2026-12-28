import { Suspense } from "react";
import { DeletionLink } from "../../admin/deletion/link";
import { AdminShell } from "../../admin-shell";
import { AdminNav } from "./nav";

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
  return (
    <AdminShell
      title={<span className="font-head">Mental Health</span>}
      nav={
        <AdminNav>
          <Suspense>
            <DeletionLink />
          </Suspense>
        </AdminNav>
      }
    >
      {children}
    </AdminShell>
  );
}
