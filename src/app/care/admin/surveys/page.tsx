import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { mainButton, Tag } from "@/components/ui";
import { listSurveys } from "@/lib/surveys/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { PageHeader, statusLabels } from "./ui";

export const metadata: Metadata = { title: "จัดการแบบสอบถาม | Vid Luv Vid U" };

const dateFormat = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeZone: "UTC",
});

async function SavedMessage({
  searchParams,
}: Pick<PageProps<"/care/admin/surveys">, "searchParams">) {
  if (!(await searchParams).saved) return null;
  return (
    <p
      role="status"
      className="mt-4 rounded-control bg-ok-soft px-4 py-3 font-bold text-ok"
    >
      บันทึกรอบแล้ว
    </p>
  );
}

async function Rounds({
  searchParams,
}: Pick<PageProps<"/care/admin/surveys">, "searchParams">) {
  if (!(await hasRole("care_admin", "/care/admin/surveys")))
    return <NoAccess />;
  const surveys = await listSurveys();
  const open = surveys.filter((survey) => survey.status === "open");

  return (
    <>
      <PageHeader
        summary={
          open.length > 0
            ? open
                .map(
                  (s) => `รอบที่ ${s.round} เปิดอยู่ ตอบแล้ว ${s.response_count} คน`,
                )
                .join(", ")
            : "ตอนนี้ไม่มีรอบที่เปิดอยู่"
        }
      >
        <Link href="/care/admin/surveys/new" className={mainButton}>
          สร้างรอบใหม่
        </Link>
      </PageHeader>
      <Suspense>
        <SavedMessage searchParams={searchParams} />
      </Suspense>
      {surveys.length === 0 ? (
        <p className="mt-5 p-7 surface-paper">
          ยังไม่มีแบบสอบถาม กดสร้างรอบใหม่เพื่อเริ่มรอบแรก
        </p>
      ) : (
        <ul className="mt-5 flex max-w-3xl flex-col gap-2">
          {surveys.map((survey) => (
            <li key={survey.id} className="even:sm:ml-5">
              <Link
                href={`/care/admin/surveys/${survey.id}`}
                className="group flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-7 py-6 surface-paper"
              >
                <span>
                  <span className="block text-[19px] leading-8 font-bold group-hover:underline">
                    รอบที่{" "}
                    <span className="font-head text-[30px] font-normal">
                      {survey.round}
                    </span>
                  </span>
                  <span className="block text-sm leading-[22px] text-ink-muted">
                    {dateFormat.formatRange(
                      new Date(survey.opens_on),
                      new Date(survey.closes_on),
                    )}{" "}
                    ปิด {survey.closes_at} น.
                  </span>
                  <span className="block text-sm leading-[22px] text-ink-muted">
                    {survey.question_count} คำถาม
                  </span>
                </span>
                <span className="flex items-center gap-5">
                  <span>
                    ตอบแล้ว{" "}
                    <strong className="text-[21px] tabular-nums">
                      {survey.response_count}
                    </strong>{" "}
                    คน
                  </span>
                  <Tag>{statusLabels[survey.status]}</Tag>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-ink-muted">
        ระบบสร้างรอบถัดไปให้ทุก 2 สัปดาห์ โดยใช้คำถามเดิม แก้คำถามหรือวันที่ได้ก่อนรอบเปิด
      </p>
      <p className="mt-2 text-sm text-ink-muted">
        ระบบนับเฉพาะจำนวนผู้ตอบ และไม่แสดงว่าใครตอบ
      </p>
    </>
  );
}

export default function SurveysPage({
  searchParams,
}: PageProps<"/care/admin/surveys">) {
  return (
    <Suspense fallback={<PageHeader summary="กำลังโหลด…" />}>
      <Rounds searchParams={searchParams} />
    </Suspense>
  );
}
