import { Suspense } from "react";
import { DeletionLink } from "../../admin/deletion/link";
import { AdminNav } from "../../admin-nav";
import { AdminShell } from "../../admin-shell";

const pages = [
  { segment: "surveys", name: "แบบสอบถาม" },
  { segment: "results", name: "ผลสรุป" },
  { segment: "feedback", name: "ความเห็นนิรนาม" },
  { segment: "support", name: "คำขอคุยกับ HR" },
  { segment: "data-questions", name: "คำถามเรื่องข้อมูล" },
  { segment: "thanks", name: "คำขอบคุณ" },
  { segment: "changes", name: "You Said, We Did" },
];

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
  return (
    <AdminShell
      title={<span className="font-head">Mental Health</span>}
      nav={
        <AdminNav label="Mental Health Admin" base="/care/admin" pages={pages}>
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
