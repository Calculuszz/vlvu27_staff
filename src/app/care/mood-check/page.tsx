import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { mainButton } from "../admin/surveys/ui";
import { nextRound } from "./done";
import { MoodCheckForm } from "./form";

export const metadata: Metadata = { title: "Mood Check | Vid Luv Vid U" };

const battery = "relative w-auto drop-shadow-[0_5px_4px_#3a223059]";

function Notice({
  title,
  picture,
  children,
}: {
  title: string;
  picture?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      {picture}
      <div className="-mx-3 px-7 py-8 surface-paper">
        <h1 className="text-[28px] leading-10 font-bold">{title}</h1>
        <p className="mt-1">{children}</p>
      </div>
      <Link href="/" className={`${mainButton} mt-auto w-full`}>
        กลับไปหน้าแรก
      </Link>
    </div>
  );
}

function AnsweredPicture() {
  return (
    <div className="relative -mx-6 flex h-64 items-center justify-center gap-1">
      <div className="absolute inset-y-3 right-1 -left-10 -rotate-3 surface-paper-mist" />
      <Image
        src="/batteries/battery-3.png"
        alt=""
        loading="eager"
        width={116}
        height={243}
        className={`${battery} h-[243px] -rotate-10`}
      />
      <Image
        src="/textures/crayon-check.png"
        alt=""
        loading="eager"
        width={120}
        height={105}
        className="relative rotate-6"
      />
    </div>
  );
}

function ClosedPicture() {
  return (
    <div className="relative -mx-6 flex h-64 items-center justify-center">
      <div className="absolute inset-y-3 -right-10 left-28 rotate-3 surface-paper-lilac" />
      {["-rotate-10", "-translate-y-4 rotate-2", "rotate-11"].map(
        (turn, index) => (
          <Image
            key={turn}
            src={`/batteries/battery-${index + 1}.png`}
            alt=""
            loading="eager"
            width={104}
            height={218}
            className={`${battery} h-[218px] ${turn}`}
          />
        ),
      )}
    </div>
  );
}

async function MoodCheck() {
  const survey = await getCurrentSurvey();
  if (survey === "signed-out") {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อตอบ Mood Check
      </Notice>
    );
  }
  if (!survey) {
    return (
      <Notice title="ยังไม่มีรอบที่เปิด">รอบแรกยังไม่เริ่ม เปิดเมื่อไรเราจะบอกในเว็บนี้</Notice>
    );
  }
  if (survey.status === "closed") {
    return (
      <Notice title="รอบนี้ปิดแล้ว" picture={<ClosedPicture />}>
        ปิดรับเมื่อ{survey.closes} {nextRound(survey.nextOpens)}
      </Notice>
    );
  }
  if (survey.answered) {
    return (
      <Notice title="รอบนี้ตอบแล้ว" picture={<AnsweredPicture />}>
        แต่ละรอบตอบได้ครั้งเดียว คำตอบไม่ผูกกับชื่อ เราเลยเปิดให้แก้ไม่ได้{" "}
        {nextRound(survey.nextOpens)}
      </Notice>
    );
  }
  return (
    <MoodCheckForm
      key={survey.id}
      id={survey.id}
      questions={survey.questions}
      closes={survey.closes}
      nextOpens={survey.nextOpens}
    />
  );
}

export default function MoodCheckPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="h-[70px] bg-[url(/textures/bar-care.png)] bg-size-[100%_100%] px-2 pt-1">
        <div className="mx-auto flex max-w-[480px] items-center gap-1">
          <Link
            href="/"
            aria-label="กลับไปหน้าแรก"
            className="grid size-11 place-items-center rounded-control"
          >
            <Image src="/icons/caret-left.svg" alt="" width={22} height={22} />
          </Link>
          <p className="font-head text-[21px] leading-8">Mood Check</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-7 pb-6">
        <Suspense fallback={<p role="status">กำลังโหลด…</p>}>
          <MoodCheck />
        </Suspense>
      </main>
    </div>
  );
}
