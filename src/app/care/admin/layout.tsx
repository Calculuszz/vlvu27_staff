import { Suspense } from "react";
import { DeletionLink } from "../../admin/deletion/link";
import { AdminNav } from "../../admin-nav";
import { careAdmin } from "../../admin-pages";
import { AdminShell } from "../../admin-shell";

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
  return (
    <AdminShell
      title={<span className="font-head">Mental Health</span>}
      nav={
        <AdminNav {...careAdmin}>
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
