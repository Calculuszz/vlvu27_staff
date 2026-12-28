import type { Metadata } from "next";
import { Suspense } from "react";
import {
  getDeletionDuty,
  listDeletionItems,
  listDeletions,
} from "@/lib/deletion/data";
import { DeletionBoard } from "./board";

export const metadata: Metadata = { title: "ลบข้อมูล | Vid Luv Vid U" };

function Header() {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        ลบข้อมูล
      </h1>
      <p>ลบได้เมื่อหัวหน้า HR อนุมัติแล้วเท่านั้น และระบบบันทึกทุกครั้ง</p>
    </header>
  );
}

async function Deletion() {
  const person = await getDeletionDuty();
  if (!person) {
    return (
      <div className="max-w-xl p-7 surface-paper">
        <h1 className="text-[28px] leading-[44px] font-bold">
          หน้านี้สำหรับคนที่ดูแลการลบ
        </h1>
        <p>มีแค่หัวหน้า HR กับผู้ดูแลระบบหลักที่เปิดได้</p>
      </div>
    );
  }
  const [items, records] = await Promise.all([
    listDeletionItems(),
    listDeletions(),
  ]);
  return (
    <>
      <Header />
      <DeletionBoard duty={person.duty} items={items} records={records} />
    </>
  );
}

export default function DeletionPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header />
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        </>
      }
    >
      <Deletion />
    </Suspense>
  );
}
