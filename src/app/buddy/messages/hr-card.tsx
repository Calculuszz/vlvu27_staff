import Link from "next/link";
import { arrow } from "@/components/ui";

/** Shown near what was reported or hidden. */
export const hrCard = (
  <Link
    href="/care/support"
    className="-mx-1 flex min-h-[105px] items-center gap-3 px-6 py-5 surface-paper-mist"
  >
    <span className="flex-1 leading-[25px]">
      <b className="block">ไม่สบายใจกับเรื่องนี้ไหม</b>
      ขอคุยกับ HR ได้เสมอ
    </span>
    {arrow}
  </Link>
);
