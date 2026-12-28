import Link from "next/link";
import { AdminShell } from "../admin-shell";

const linkClass = "flex min-h-12 items-center px-5 font-semibold";

/** What only the main system admin and the head of HR use. */
export default function SystemAdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminShell
      title={<span className="font-bold">ผู้ดูแลระบบหลัก</span>}
      nav={
        <nav
          aria-label="ผู้ดูแลระบบหลัก"
          className="mt-2 flex flex-wrap lg:flex-col lg:flex-nowrap"
        >
          {/* Becomes a link when the page exists (VLV-5). */}
          <p className={`${linkClass} text-ink-muted max-lg:hidden`}>สิทธิ์ผู้ใช้</p>
          {/* The only page here so far, so always the current one. */}
          <Link
            href="/admin/deletion"
            aria-current="page"
            className="flex min-h-[50px] items-center px-5 font-bold surface-label-sun"
          >
            ลบข้อมูล
          </Link>
          <Link href="/" className={`${linkClass} hover:underline lg:mt-5`}>
            กลับไปหน้า Staff
          </Link>
        </nav>
      }
    >
      {children}
    </AdminShell>
  );
}
