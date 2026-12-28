import Link from "next/link";
import { getDeletionDuty } from "@/lib/deletion/data";

/**
 * Takes the head of HR and the main system admin from the Mental Health menu to
 * the deletion page. Shows nothing to anyone else. Goes inside Suspense.
 */
export async function DeletionLink() {
  if (!(await getDeletionDuty())) return null;
  return (
    <Link
      href="/admin/deletion"
      className="flex min-h-12 items-center px-5 font-semibold hover:underline"
    >
      ลบข้อมูล
    </Link>
  );
}
