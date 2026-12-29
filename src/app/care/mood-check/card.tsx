import Image from "next/image";
import Link from "next/link";
import { mainButton } from "@/components/ui";
import type { CurrentSurvey } from "@/lib/surveys/mood-check";
import { nextRound } from "./done";

/**
 * The Mood Check part of the Mental Health page. Without a survey it says only
 * what is true of every round, for while the round loads or cannot be loaded.
 */
export function MoodCheckCard({
  survey = "signed-out",
}: {
  survey?: CurrentSurvey | "signed-out" | null;
}) {
  let lines = ["ใช้เวลา 30 วินาที", "เปิดรอบใหม่ทุก 2 สัปดาห์"];
  let canAnswer = true;
  if (!survey) {
    lines = ["รอบแรกยังไม่เริ่ม", "เปิดเมื่อไรเราจะบอกในเว็บนี้"];
    canAnswer = false;
  } else if (survey !== "signed-out") {
    canAnswer = survey.status === "open" && !survey.answered;
    lines = canAnswer
      ? ["ใช้เวลา 30 วินาที", `ปิดรับ${survey.closes.replace(" น.", "\u00a0น.")}`]
      : [
          survey.answered ? "รอบนี้ตอบแล้ว ขอบคุณนะ" : "รอบนี้ปิดแล้ว",
          nextRound(survey.nextOpens),
        ];
  }

  return (
    <div className="flex min-h-[207px] items-center gap-2 py-6 pr-6 pl-4 surface-paper-sun">
      <Image
        src="/batteries/battery-3.png"
        alt=""
        width={96}
        height={201}
        loading="eager"
        className="-my-6 h-[201px] w-auto shrink-0 -rotate-7 drop-shadow-[0_5px_4px_#3a223059]"
      />
      <div className="min-w-0 flex-1 pl-3">
        <h2 className="font-head text-[25px] leading-[38px] font-bold">
          Mood Check
        </h2>
        {lines.map((line) => (
          <p key={line} className="leading-[25px]">
            {line}
          </p>
        ))}
        {canAnswer && (
          <Link href="/care/mood-check" className={`${mainButton} mt-2`}>
            เช็กอินรอบนี้
          </Link>
        )}
      </div>
    </div>
  );
}
