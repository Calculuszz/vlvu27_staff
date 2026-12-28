import type { Metadata } from "next";
import { Suspense } from "react";
import { getSurvey } from "@/lib/surveys/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../../admin-shell";
import { SurveyForm } from "../survey-form";
import { PageHeader, statusLabels } from "../ui";

export const metadata: Metadata = { title: "แก้แบบสอบถาม | Vid Luv Vid U" };

async function EditSurvey({
  params,
}: Pick<PageProps<"/care/admin/surveys/[id]">, "params">) {
  if (!(await hasRole("care_admin", "/care/admin/surveys")))
    return <NoAccess />;
  const survey = await getSurvey((await params).id);
  if (!survey) return <PageHeader summary="ไม่พบรอบนี้" />;

  return (
    <SurveyForm
      id={survey.id}
      heading={
        <>
          รอบที่ <span className="font-head font-normal">{survey.round}</span>
        </>
      }
      summary={`รอบที่ ${survey.round} ${statusLabels[survey.status]} ตอบแล้ว ${survey.response_count} คน`}
      initial={{
        opensOn: survey.opens_on,
        closesOn: survey.closes_on,
        closesAt: survey.closes_at,
        questions: survey.questions,
      }}
      locked={survey.response_count > 0}
    />
  );
}

export default function EditSurveyPage({
  params,
}: PageProps<"/care/admin/surveys/[id]">) {
  return (
    <Suspense fallback={<PageHeader summary="กำลังโหลด…" />}>
      <EditSurvey params={params} />
    </Suspense>
  );
}
