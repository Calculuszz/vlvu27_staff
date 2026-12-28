import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { quietButton } from "@/components/ui";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../ui";
import { nextRound } from "./done";
import { MoodCheckForm } from "./form";

export const metadata: Metadata = { title: "Mood Check | Vid Luv Vid U" };

const battery = "relative w-auto drop-shadow-[0_5px_4px_#3a223059]";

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
  await requireStaff("/care/mood-check");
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
      <Notice
        title="รอบนี้ปิดแล้ว"
        picture={<ClosedPicture />}
        main={{ href: "/care/support", label: "อยากคุยกับ HR" }}
        more={
          <Link href="/care/feedback" className={quietButton}>
            ส่งความเห็นนิรนาม
          </Link>
        }
      >
        ปิดรับเมื่อ{survey.closes} {nextRound(survey.nextOpens)} ถ้ามีเรื่องอยากบอกตอนนี้
        ไม่ต้องรอ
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
    <CarePage title={<span className="font-head font-normal">Mood Check</span>}>
      <Suspense fallback={<Loading />}>
        <MoodCheck />
      </Suspense>
    </CarePage>
  );
}
