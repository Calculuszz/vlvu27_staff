import Link from "next/link";
import { countWaitingReports } from "@/lib/message-reports/data";
import { getMe } from "@/lib/staff/me";

/**
 * Tells Buddy–Budder admins that reported messages wait for them. Nothing is sent
 * by email, so put this on the pages people land on, inside Suspense.
 */
export async function ReportReminder() {
  if (!(await getMe())?.info?.roles.includes("buddy_admin")) return null;
  const waiting = await countWaitingReports();
  if (waiting === 0) return null;

  return (
    <Link
      href="/buddy/admin/reports"
      className="my-3 block px-6 py-5 surface-paper-blush"
    >
      <span className="block font-bold">
        มีข้อความที่ถูกรายงานรอตรวจ {waiting} เรื่อง
      </span>
      <span className="underline">เปิดดูและตัดสิน</span>
    </Link>
  );
}
