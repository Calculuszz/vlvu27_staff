import Link from "next/link";
import { getSupportDuty } from "@/lib/support/desk";

/**
 * Tells the two people in HR what waits for them. The backup is only told once
 * a request is overdue. Put this on the page people land on, inside Suspense.
 */
export async function SupportReminder() {
  const desk = await getSupportDuty();
  if (!desk) return null;
  const { duty, waiting, overdue } = desk;
  if (duty === "backup" ? !overdue : !waiting) return null;

  return (
    <Link
      href="/care/admin/support"
      className="my-3 block px-6 py-5 surface-paper-sun"
    >
      <span className="block font-bold">
        {overdue > 0
          ? `มีคำขอคุยกับ HR เกินกำหนด ${overdue} เรื่อง`
          : `มีคำขอคุยกับ HR รอติดต่อ ${waiting} เรื่อง`}
      </span>
      <span className="underline">
        {duty === "backup" ? "คุณเป็นคนสำรอง เปิดดูแล้วช่วยรับเรื่อง" : "เปิดดูคำขอ"}
      </span>
    </Link>
  );
}
