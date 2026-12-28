import Link from "next/link";
import { getDeletionDuty } from "@/lib/deletion/data";

/**
 * Tells the head of HR and the main system admin what waits for them, because
 * nothing is deleted by itself. Goes on the page people land on, inside Suspense.
 */
export async function DeletionReminder() {
  const person = await getDeletionDuty();
  if (!person?.todo) return null;
  return (
    <Link
      href="/admin/deletion"
      className="my-3 block px-6 py-5 surface-paper-blush"
    >
      <span className="block font-bold">
        {person.duty === "approver"
          ? `มีข้อมูลถึงกำหนดลบ รอคุณอนุมัติ ${person.todo} รายการ`
          : `หัวหน้า HR อนุมัติแล้ว รอคุณลบ ${person.todo} รายการ`}
      </span>
      <span className="underline">เปิดดูรายการ</span>
    </Link>
  );
}
