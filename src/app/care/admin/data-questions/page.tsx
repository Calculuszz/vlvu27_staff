import type { Metadata } from "next";
import { Suspense } from "react";
import { listDataQuestions } from "@/lib/data-questions/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";

import { QuestionList } from "./list";

export const metadata: Metadata = {
  title: "คำถามเรื่องข้อมูล | Vid Luv Vid U",
};

function Header() {
  return (
    <header>
      <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
        คำถามเรื่องข้อมูล
      </h1>
      <p>คำตอบจะขึ้นในหน้าถามเรื่องข้อมูลของคนที่ถาม หน้านี้ไม่แสดงชื่อคนถาม</p>
    </header>
  );
}

async function DataQuestions() {
  if (!(await hasRole("care_admin", "/care/admin/data-questions")))
    return <NoAccess />;
  const items = await listDataQuestions();
  return (
    <>
      <Header />
      {items.length > 0 ? (
        <QuestionList items={items} />
      ) : (
        <p className="mt-5 max-w-3xl p-7 surface-paper">
          ยังไม่มีคำถาม เมื่อมีคนถาม คำถามจะขึ้นที่นี่
        </p>
      )}
    </>
  );
}

export default function DataQuestionsAdminPage() {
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
      <DataQuestions />
    </Suspense>
  );
}
