"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { ReportSheet } from "@/components/report-sheet";
import { mainButton, quietButton, sticker } from "@/components/ui";
import { type Letter, MAX_DETAILS } from "@/lib/letters/schema";
import { hrCard } from "../../hr-card";
import { reportLetter } from "../actions";
import { isComingOut, letterIsOut } from "../coming-out";
import { OpenEnvelope } from "../pictures";
import { Unsealing } from "./unsealing";

const notShown = {
  hidden: "จดหมายฉบับนี้ถูกซ่อน หลัง Admin ตรวจแล้ว",
  reported: "คุณรายงานจดหมายฉบับนี้แล้ว ซ่อนไว้ให้ก่อน ระหว่างรอ Admin ตรวจ",
};

/** An open letter: one that came, or one that the visitor sent. */
export function LetterView({
  letter,
  partner,
  day,
  canAnswer,
}: {
  letter: Letter;
  partner: string;
  /** When it was sent, as dayName() writes it. */
  day: string;
  canAnswer: boolean;
}) {
  const { id, body, is_mine, signed_as, real_name, status } = letter;
  const router = useRouter();
  const [moving, setMoving] = useState(() => isComingOut(id));
  const [reporting, setReporting] = useState(false);

  // Next.js keeps a page that someone left, and the sheet would still be open.
  useLayoutEffect(() => () => setReporting(false), []);

  function stop() {
    letterIsOut();
    setMoving(false);
  }

  if (status !== "shown") {
    return (
      <>
        <h1 className="sr-only">จดหมายลับ</h1>
        <p className="flex min-h-[70px] items-center gap-2 rounded-[10px] border-2 border-dashed border-[#b9a3a8] px-3.5 py-3 text-ink-muted">
          <Image
            src="/icons/eye-slash.svg"
            alt=""
            width={20}
            height={20}
            className="shrink-0"
          />
          {notShown[status]}
        </p>
        <div className="mt-4">{hrCard}</div>
      </>
    );
  }

  return (
    // Pressing anywhere shows the whole letter at once.
    <div className="flex flex-1 flex-col" onPointerDown={stop}>
      <h1 className="sr-only">
        {is_mine ? `จดหมายที่คุณส่งถึง ${partner}` : `จดหมายจาก ${signed_as}`}
      </h1>
      <Unsealing moving={moving}>
        <article
          className={`surface-page-ruled relative -mt-1.5 min-h-[306px] pt-[67px] pr-6 pb-[35px] pl-[66px] font-hand text-lg leading-[34px] ${moving ? "motion-safe:animate-letter-out" : ""}`}
          onAnimationEnd={stop}
        >
          <p className="wrap-anywhere whitespace-pre-line">{body}</p>
          {/* Leaves room for the heart. */}
          <p className="pr-10 wrap-anywhere">จาก {signed_as}</p>
          {real_name && (
            <p className="pr-10 wrap-anywhere">ชื่อจริง {real_name}</p>
          )}
          <Image
            src="/heart-small.png"
            alt=""
            width={64}
            height={64}
            className={`idle-beat ${sticker} absolute right-[10px] -bottom-3 rotate-9`}
          />
        </article>
      </Unsealing>
      <div aria-hidden className="relative -mt-[136px] h-[417px]">
        <OpenEnvelope
          className={`absolute top-0 left-[calc(50%-201px)] w-[402px] -rotate-2 ${moving ? "motion-safe:invisible" : ""}`}
        />
      </div>
      <div className="relative mt-auto flex flex-col items-center gap-2 pt-[59px] pb-1">
        {is_mine ? (
          <p className="text-center">
            คุณส่งถึง {partner} {day}
          </p>
        ) : (
          <>
            {canAnswer && (
              <Link
                href={`/buddy/messages/letters/new?chat=${letter.pair_id}`}
                className={`${mainButton} w-full`}
              >
                เขียนตอบ
              </Link>
            )}
            <button
              type="button"
              className={`${quietButton} gap-2`}
              onClick={() => setReporting(true)}
            >
              <Image
                src="/icons/flag-large.svg"
                alt=""
                width={24}
                height={24}
              />
              รายงานจดหมาย
            </button>
          </>
        )}
      </div>
      {reporting && (
        <ReportSheet
          title="รายงานจดหมายนี้"
          text={body ?? ""}
          note="Admin Buddy&Budder จะเห็นจดหมายที่คุณรายงาน คู่ของคุณจะไม่รู้ว่าคุณรายงาน"
          maxDetails={MAX_DETAILS}
          textClassName="-mx-1.5 -mb-2 px-6 py-[18px]"
          choiceClassName="-my-1 min-h-[55px] py-3"
          onReport={async (reason, details) => {
            const problem = await reportLetter({ id, reason, details });
            if (!problem) router.refresh();
            return problem;
          }}
          onClose={() => setReporting(false)}
        />
      )}
    </div>
  );
}
