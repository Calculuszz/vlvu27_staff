import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { mainButton, plainButton } from "@/components/ui";
import { listPairs } from "@/lib/pairs/data";
import { joinPairs, openPeople } from "@/lib/pairs/pairs";
import { listStaff } from "@/lib/staff/admin";
import { isAdmin } from "@/lib/staff/roles";
import { getWaiting } from "@/lib/staff/waiting";
import { AdminIcon, type IconName } from "../admin-icon";
import { NoAccess } from "../admin-shell";

export const metadata: Metadata = { title: "หน้าผู้ดูแล | Vid Luv Vid U" };

const header = (
  <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
    หน้าแรก
  </h1>
);

const often: { icon: IconName; href: string; name: string }[] = [
  { icon: "plus", href: "/buddy/admin/announcements", name: "ลงประกาศ" },
  { icon: "plus", href: "/buddy/admin/missions/new", name: "เพิ่มภารกิจ" },
  { icon: "rank", href: "/buddy/admin/missions", name: "อัปเดตอันดับ" },
  { icon: "chart", href: "/care/admin/results", name: "ดูผลสรุปแบบสอบถาม" },
];

async function Home() {
  if (!(await isAdmin("/admin"))) return <NoAccess />;
  const [waiting, rows, people] = await Promise.all([
    getWaiting(),
    listPairs(),
    listStaff(),
  ]);
  const { reports, questions, feedback, requests, support, deletion } = waiting;
  const alone = openPeople(people, joinPairs(rows, people)).length;
  // What cannot wait comes first.
  const todo = [
    requests > 0 && {
      title: `คำขอคุยกับ HR ${requests} เรื่อง`,
      note: support?.overdue ? "มีเรื่องที่เกินกำหนดแล้ว" : "มีคนรอให้ติดต่อกลับ",
      action: "เปิดดูคำขอ",
      href: "/care/admin/support",
      icon: "care" as const,
    },
    reports > 0 && {
      title: `ข้อความถูกรายงาน ${reports} ข้อความ`,
      note: "อ่านแล้วเลือกว่าจะซ่อนหรือปล่อยไว้",
      action: "ตรวจข้อความ",
      href: "/buddy/admin/reports",
      icon: "flag" as const,
    },
    questions > 0 && {
      title: `คำถามเรื่องข้อมูล ${questions} ข้อ`,
      note: "คำตอบจะขึ้นในหน้าของคนที่ถาม",
      action: "ตอบคำถาม",
      href: "/care/admin/data-questions",
      icon: "ask" as const,
    },
    feedback > 0 && {
      title: `ความเห็นนิรนามใหม่ ${feedback} ข้อความ`,
      note: "อ่านแล้วเลือกหมวดและสถานะ",
      action: "อ่านความเห็น",
      href: "/care/admin/feedback",
      icon: "inbox" as const,
    },
    deletion &&
      deletion.todo > 0 && {
        title: `ข้อมูลถึงกำหนดลบ ${deletion.todo} รายการ`,
        note:
          deletion.duty === "approver" ? "รอคุณอนุมัติ" : "หัวหน้า HR อนุมัติแล้ว รอคุณลบ",
        action: "เปิดดูรายการ",
        href: "/admin/deletion",
        icon: "access" as const,
      },
    alone > 0 && {
      title: `Staff ${alone} คนยังมีคู่ไม่ครบ`,
      note: "เลือก 2 คนแล้วจับคู่ได้เลย",
      action: "จับคู่",
      href: "/buddy/admin/pairs",
      icon: "buddy" as const,
    },
  ].filter((item) => !!item);

  return (
    <>
      {header}
      <p>
        {todo.length > 0
          ? `มี ${todo.length} เรื่องรอจัดการ`
          : "ไม่มีเรื่องค้าง จัดการครบแล้ว"}
      </p>
      {todo.length > 0 && (
        <ul className="mt-5 px-6 py-3 surface-paper">
          {todo.map(({ title, note, action, href, icon }, index) => (
            <li
              key={href}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-3.5 last:border-0"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft">
                <AdminIcon name={icon} />
              </span>
              <div className="min-w-0 flex-1 basis-52">
                <h2 className="text-lg leading-7 font-bold">{title}</h2>
                <p>{note}</p>
              </div>
              <Link
                href={href}
                className={`${index === 0 ? mainButton : plainButton} max-sm:ml-16`}
              >
                {action}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section aria-labelledby="often" className="mt-7">
        <h2 id="often" className="text-[21px] leading-8 font-bold">
          ทำบ่อย
        </h2>
        <div className="mt-3 flex flex-wrap gap-3">
          {often.map(({ icon, href, name }) => (
            <Link key={href} href={href} className={plainButton}>
              <AdminIcon name={icon} />
              {name}
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <>
          {header}
          <p role="status">กำลังโหลด…</p>
        </>
      }
    >
      <Home />
    </Suspense>
  );
}
