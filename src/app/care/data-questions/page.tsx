import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { Tag } from "@/components/ui";
import { listMyDataQuestions } from "@/lib/data-questions/data";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../ui";
import { QuestionForm } from "./form";

export const metadata: Metadata = { title: "ถามเรื่องข้อมูล | Vid Luv Vid U" };

async function DataQuestions() {
  await requireStaff("/care/data-questions");
  const questions = await listMyDataQuestions();
  if (!questions) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อถามแอดมิน หรืออ่านคำตอบ
      </Notice>
    );
  }
  return (
    <>
      <h1 className="text-[28px] leading-[42px] font-bold">ถามแอดมินเรื่องข้อมูล</h1>
      <p className="mb-5">แอดมินตอบกลับที่หน้านี้ ไม่มีแจ้งเตือนทางอีเมลหรือ LINE</p>
      <QuestionForm />
      {questions.length > 0 && (
        <section aria-labelledby="my-questions" className="mt-9">
          <h2 id="my-questions" className="text-[21px] leading-8 font-bold">
            คำถามของคุณ
          </h2>
          <ul className="-mx-2.5 mt-2 flex flex-col gap-3">
            {questions.map(({ id, question, asked, answer, answered }) => (
              <li key={id} className="px-6 py-5 surface-paper">
                <p className="text-sm leading-[22px] text-ink-muted">
                  ถามเมื่อ {asked}
                </p>
                <p className="font-hand text-[17px] leading-7 wrap-anywhere whitespace-pre-line">
                  {question}
                </p>
                {answer ? (
                  <div className="mt-3 border-t border-line pt-3">
                    <p className="font-bold">แอดมินตอบเมื่อ {answered}</p>
                    <p className="wrap-anywhere whitespace-pre-line">
                      {answer}
                    </p>
                  </div>
                ) : (
                  <div className="mt-2 -ml-1">
                    <Tag tone="busy">รอแอดมินตอบ</Tag>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function DataQuestionsPage() {
  return (
    <CarePage title="ถามเรื่องข้อมูล">
      <Suspense fallback={<Loading />}>
        <DataQuestions />
      </Suspense>
    </CarePage>
  );
}
