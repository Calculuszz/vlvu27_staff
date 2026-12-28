import type { Metadata } from "next";
import { Suspense } from "react";
import { isCareAdmin } from "@/lib/surveys/data";
import { SurveyForm } from "../survey-form";
import { NoAccess, PageHeader } from "../ui";

export const metadata: Metadata = { title: "สร้างรอบใหม่ | Vid Luv Vid U" };

async function NewSurvey() {
  if (!(await isCareAdmin())) return <NoAccess />;
  return (
    <SurveyForm
      id={null}
      heading="รอบใหม่"
      summary="เพิ่มคำถาม แล้วตั้งวันเปิดกับวันปิด"
      initial={{ opensOn: "", closesOn: "", closesAt: "18:00", questions: [] }}
      locked={false}
    />
  );
}

export default function NewSurveyPage() {
  return (
    <Suspense fallback={<PageHeader summary="กำลังโหลด…" />}>
      <NewSurvey />
    </Suspense>
  );
}
