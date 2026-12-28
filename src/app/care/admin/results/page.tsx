import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { mainButton } from "@/components/ui";
import {
  forDepartment,
  levelsOf,
  listResults,
  type QuestionResult,
  type RoundResults,
  trendOf,
} from "@/lib/surveys/results";
import type { Question } from "@/lib/surveys/schema";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";

import { Columns, Rows, Trend } from "./charts";
import { ResultPicker } from "./result-picker";

export const metadata: Metadata = {
  title: "ผลสรุป Mood Check | Vid Luv Vid U",
};

const cardTitle = "text-[21px] leading-8 font-bold wrap-break-word";

function Header({
  round,
  summary,
  children,
}: {
  round?: number;
  summary: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
          ผลสรุป{" "}
          {round ? (
            <>
              รอบที่ <span className="font-head font-normal">{round}</span>
            </>
          ) : (
            <span className="font-head font-normal">Mood Check</span>
          )}
        </h1>
        <p>{summary}</p>
      </div>
      {children && (
        <div className="flex flex-wrap items-end gap-3">{children}</div>
      )}
    </header>
  );
}

function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex max-w-[720px] gap-3 px-5 py-5 surface-paper">
      <Image
        src="/icons/info.svg"
        alt=""
        width={24}
        height={24}
        className="shrink-0 self-start"
      />
      <div className="text-[15px] leading-[23px]">
        <h2 className="text-base leading-6 font-bold">{title}</h2>
        <p className="mt-0.5">{children}</p>
      </div>
    </div>
  );
}

function Texts({ texts }: { texts: string[] }) {
  return (
    <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto" tabIndex={0}>
      {texts.map((text, index) => (
        <li
          key={index}
          className="border-b border-line pb-2 wrap-break-word whitespace-pre-line last:border-0"
        >
          {text}
        </li>
      ))}
    </ul>
  );
}

function QuestionCard({
  question,
  result,
  responses,
}: {
  question: Question;
  result: QuestionResult;
  responses: number;
}) {
  const levels = levelsOf(question);
  const { answered, counts, texts } = result;
  const notes = [
    answered < responses && `ข้อนี้มีคนตอบ ${answered} คน`,
    question.type === "choice" &&
      question.multiple &&
      "เลือกได้หลายข้อ จำนวนรวมจึงมากกว่าผู้ตอบ",
    question.type === "score" && `1 คือน้อยที่สุด ${question.max} คือมากที่สุด`,
    texts.length > 0 && "เรียงตามตัวอักษร ไม่ได้เรียงตามเวลาที่ส่ง",
  ].filter(Boolean);

  return (
    <section
      className={`flex min-w-0 flex-col gap-4 px-7 py-6 ${
        levels || question.type === "text"
          ? "surface-paper"
          : "surface-paper-mist lg:rotate-[0.5deg]"
      }`}
    >
      <h2 className={cardTitle}>{question.prompt}</h2>
      {levels ? (
        <Columns levels={levels} counts={counts} />
      ) : question.type === "image" || question.type === "choice" ? (
        <>
          <Rows options={question.options} counts={counts} />
          {texts.length > 0 && (
            <div>
              <h3 className="mb-2 font-bold">ที่พิมพ์ใน “อื่น ๆ”</h3>
              <Texts texts={texts} />
            </div>
          )}
        </>
      ) : texts.length > 0 ? (
        <Texts texts={texts} />
      ) : (
        <p>
          {answered > 0
            ? `มีคนเขียน ${answered} คน ข้อความถูกลบตามกำหนดแล้ว`
            : "รอบนี้ไม่มีใครเขียนข้อนี้"}
        </p>
      )}
      {notes.length > 0 && (
        <p className="text-sm leading-[22px] text-ink-muted">
          {notes.join(" ")}
        </p>
      )}
    </section>
  );
}

function Trends({
  round,
  rounds,
  department,
}: {
  round: RoundResults;
  rounds: RoundResults[];
  department: string;
}) {
  const scales = round.questions.flatMap((question) => {
    const levels = levelsOf(question);
    return levels
      ? [{ question, levels, points: trendOf(question, rounds) }]
      : [];
  });
  const ready = scales.filter(
    ({ points }) => points.filter((p) => p.average !== null).length >= 2,
  );

  if (rounds.length === 1) {
    return (
      <Notice title={`แนวโน้มจะขึ้นเมื่อปิดรอบที่ ${round.round + 1}`}>
        ตอนนี้มีผลเพียงรอบเดียว จึงยังเทียบไม่ได้ และรอบแรกไม่แยกตามฝ่าย
      </Notice>
    );
  }
  if (scales.length === 0) {
    return (
      <Notice title="รอบนี้ไม่มีแนวโน้ม">
        แนวโน้มแสดงเฉพาะคำถามแบบแบตเตอรี่และแบบคะแนน
      </Notice>
    );
  }
  if (ready.length === 0) {
    return (
      <Notice title="ยังเทียบแนวโน้มไม่ได้">
        ต้องมีอย่างน้อย 2 รอบที่ถามคำถามเดียวกัน และมีคนตอบทั้งสองรอบ
      </Notice>
    );
  }
  return ready.map(({ question, levels, points }) => (
    <section
      key={question.id}
      className="max-w-[720px] px-7 py-6 surface-paper"
    >
      <h2 className={cardTitle}>แนวโน้ม {question.prompt}</h2>
      <p className="text-sm leading-[22px] text-ink-muted">
        {department && `${department} `}ค่าเฉลี่ยจาก 1 ถึง {levels.length}{" "}
        ของแต่ละรอบ
        {rounds.length > points.length && ` แสดง ${points.length} รอบล่าสุด`}
      </p>
      <Trend points={points} levels={levels} current={round.round} />
    </section>
  ));
}

function Unanswered() {
  return (
    <div className="mt-6 max-w-[624px] lg:ml-14">
      <div className="relative mx-2 flex justify-between px-[4%] pt-7">
        <div className="absolute inset-x-0 top-0 -bottom-6 -rotate-1 surface-paper-mist" />
        {["-rotate-8", "-rotate-4", "", "rotate-4", "rotate-8"].map(
          (turn, index) => (
            <Image
              key={index}
              src={`/batteries/battery-${index + 1}.png`}
              alt=""
              width={92}
              height={193}
              loading="eager"
              className={`relative h-auto w-[16%] drop-shadow-[0_5px_4px_#3a223059] ${turn}`}
            />
          ),
        )}
      </div>
      <div className="relative -mt-3 px-6 py-7 surface-paper sm:mr-8">
        <h2 className="text-[26px] leading-[44px] font-bold sm:text-[30px]">
          ไม่มีคนตอบรอบนี้
        </h2>
        <p className="mt-1">รอบหน้าลองเปิดนานขึ้น หรือชวนใน Overview อีกครั้ง</p>
      </div>
    </div>
  );
}

function departmentNote(round: RoundResults, department: string) {
  if (department) {
    return "ข้อความที่พิมพ์ตอบไม่แยกตามฝ่าย เพื่อไม่ให้เดาได้ว่าใครเขียน ดูได้ในภาพรวมทุกฝ่าย";
  }
  if (round.round === 1) return "รอบแรกไม่แยกตามฝ่าย";
  const known = round.departments.reduce((sum, d) => sum + d.responses, 0);
  if (known === round.responses) return "เลือกฝ่ายด้านบนเพื่อดูผลแยก";
  return "บางคำตอบไม่มีข้อมูลฝ่าย จึงนับในภาพรวมอย่างเดียว";
}

async function Results({
  searchParams,
}: Pick<PageProps<"/care/admin/results">, "searchParams">) {
  if (!(await hasRole("care_admin", "/care/admin/results")))
    return <NoAccess />;
  const rounds = await listResults();
  const query = await searchParams;
  const everyone =
    rounds.find((r) => r.round === Number(query.round)) ?? rounds[0];
  if (!everyone) {
    return (
      <>
        <Header summary="ยังไม่มีรอบที่ปิดแล้ว" />
        <div className="mt-6">
          <Notice title="ผลสรุปจะขึ้นหลังปิดรอบแรก">
            จะเห็นจำนวนผู้ตอบ คำตอบแต่ละข้อ และแนวโน้มของแต่ละรอบ
          </Notice>
        </div>
      </>
    );
  }

  const departments = everyone.departments.map(({ name }) => name);
  const wanted = typeof query.department === "string" ? query.department : "";
  const department = departments.includes(wanted) ? wanted : "";
  const view = (r: RoundResults) =>
    department ? forDepartment(r, department) : r;
  const round = view(everyone);
  const { results, responses } = round;
  const picker = (
    <ResultPicker
      rounds={rounds.map((r) => r.round)}
      round={round.round}
      departments={departments}
      department={department}
    />
  );
  if (!results || responses === null) {
    return (
      <>
        <Header round={round.round} summary="ปิดรอบแล้ว">
          {picker}
          <Link href="/care/admin/surveys" className={mainButton}>
            ตั้งรอบหน้า
          </Link>
        </Header>
        <Unanswered />
      </>
    );
  }
  return (
    <>
      <Header
        round={round.round}
        summary={`ปิดรอบแล้ว ${department && `${department} `}มีผู้ตอบ ${responses} คน`}
      >
        {picker}
      </Header>
      {wanted && !department && (
        <p role="status" className="mt-4 font-bold">
          รอบนี้ไม่มีผลแยกของ {wanted} จึงแสดงภาพรวมทุกฝ่าย
        </p>
      )}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[5fr_4fr]">
        {round.questions.map((question) => {
          const result = results[question.id];
          return (
            result && (
              <QuestionCard
                key={question.id}
                question={question}
                result={result}
                responses={responses}
              />
            )
          );
        })}
      </div>
      <div className="mt-8 flex flex-col gap-6">
        <Trends
          round={round}
          rounds={rounds.map(view)}
          department={department}
        />
      </div>
      <div className="mt-6 flex max-w-[720px] flex-col gap-1 text-sm leading-[22px] text-ink-muted">
        <p>{departmentNote(everyone, department)}</p>
        <p>ผลสรุปไม่มีชื่อผู้ตอบ แต่ถ้ามีคนตอบน้อยอาจเดาได้ว่าเป็นใคร ช่วยเก็บเป็นความลับด้วย</p>
      </div>
    </>
  );
}

export default function ResultsPage({
  searchParams,
}: PageProps<"/care/admin/results">) {
  return (
    <Suspense fallback={<Header summary="กำลังโหลด…" />}>
      <Results searchParams={searchParams} />
    </Suspense>
  );
}
