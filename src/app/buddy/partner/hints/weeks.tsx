"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { SessionExpired } from "@/components/session-expired";
import { ErrorText, mainButton } from "@/components/ui";
import {
  latestHint,
  opensWhen,
  type PartnerHint,
  questions,
} from "@/lib/hints/schema";
import { signedOut } from "@/lib/staff/messages";
import { ClosedEnvelope, OpenEnvelope } from "../../messages/letters/pictures";
import { openHint } from "./actions";

const status = ({ state, opens_on }: PartnerHint) =>
  ({
    locked: opensWhen(opens_on),
    empty: "รอคู่เขียน",
    new: "มาใหม่",
    read: "อ่านแล้ว",
  })[state];

/** A place for a hint that is not there. */
const Gap = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-3.5 mt-10 grid min-h-[300px] place-content-center justify-items-center gap-2 rounded-[14px] border-3 border-dashed border-line-strong px-5 py-6 text-center">
    {children}
  </div>
);

const gapTitle = "text-2xl leading-9 font-bold text-balance";

/** The four hints of a partner, one at a time. */
export function Weeks({
  hints: loaded,
  name,
  chat,
}: {
  hints: PartnerHint[];
  /** What to call the partner. */
  name: string;
  /** The ID of the pair, which is also the ID of its chat. */
  chat: string;
}) {
  const [chosen, setChosen] = useState(() => latestHint(loaded).number);
  const [opened, setOpened] = useState<Record<number, string>>({});
  /** The hint that still has to come out of its envelope. */
  const [moving, setMoving] = useState<number>();
  const [problem, setProblem] = useState<string>();
  const [opening, startOpening] = useTransition();

  const hints = loaded.map((hint) =>
    hint.number in opened
      ? { ...hint, state: "read" as const, body: opened[hint.number] }
      : hint,
  );
  const hint = hints[chosen - 1];
  const { number, state, body } = hint;

  function choose(other: number) {
    setChosen(other);
    setMoving(undefined);
    setProblem(undefined);
  }

  function open() {
    startOpening(async () => {
      let result: Awaited<ReturnType<typeof openHint>>;
      try {
        result = await openHint(chat, number);
      } catch {
        result = { problem: "เน็ตหลุด ลองอีกครั้ง" };
      }
      startOpening(() => {
        if ("problem" in result) return setProblem(result.problem);
        const { body } = result;
        setProblem(undefined);
        setOpened((before) => ({ ...before, [number]: body }));
        setMoving(number);
      });
    });
  }

  return (
    <>
      <p className="-mt-3 text-center wrap-anywhere">คำใบ้จาก{name}</p>
      <div className="-mx-1.5 mt-1.5 grid grid-cols-4 gap-2 max-[350px]:-mx-4 max-[350px]:gap-1">
        {hints.map((one) => (
          <button
            key={one.number}
            type="button"
            aria-pressed={one.number === number}
            disabled={opening}
            onClick={() => choose(one.number)}
            className={`grid min-h-[84px] place-content-center justify-items-center pb-1 ${one.number === number ? "surface-paper-coral" : "surface-paper"}`}
          >
            <span className="sr-only">สัปดาห์ที่</span>
            <span className="font-head text-2xl leading-[34px] font-bold">
              {one.number}
            </span>
            <span className="text-sm leading-5 font-semibold whitespace-nowrap max-[350px]:text-[13px]">
              {status(one)}
            </span>
          </button>
        ))}
      </div>

      {state === "new" && (
        <>
          <ClosedEnvelope className="mx-auto mt-12 w-[344px] -rotate-3 max-[390px]:w-full" />
          <h1 className="mt-8 text-center text-[26px] leading-[39px] font-bold text-balance">
            คำใบ้สัปดาห์ที่ {number} มาแล้ว
          </h1>
        </>
      )}

      {state === "read" && (
        // Pressing anywhere shows the whole hint at once.
        <div onPointerDown={() => setMoving(undefined)}>
          <article
            key={number}
            className={`relative z-10 mx-3.5 mt-6 flex min-h-[330px] flex-col justify-center gap-2 bg-[#fffbef] px-6 py-8 text-center drop-shadow-[0_3px_4px_#3a22304d] ${moving === number ? "motion-safe:animate-letter-out" : ""}`}
            onAnimationEnd={() => setMoving(undefined)}
          >
            <h1 className="leading-7 text-ink-muted">
              {questions[number - 1].question}
            </h1>
            <p
              className={`font-bold text-balance wrap-anywhere whitespace-pre-line ${
                // Up to 200 characters, and a long one would not fit so large.
                (body?.length ?? 0) > 90
                  ? "text-xl leading-8"
                  : "text-[26px] leading-[41px]"
              }`}
            >
              {body}
            </p>
          </article>
          <div aria-hidden className="relative -mt-[242px] h-[374px]">
            <OpenEnvelope className="absolute top-0 left-[calc(50%-180px)] w-[360px] max-[360px]:left-0 max-[360px]:w-full" />
          </div>
        </div>
      )}

      {state === "empty" && (
        <Gap>
          <ClosedEnvelope className="w-[120px] -rotate-5 opacity-45 grayscale" />
          <h1 className={`mt-2 ${gapTitle}`}>คู่ยังไม่ได้เขียนข้อนี้</h1>
          <p>เขียนเมื่อไร จะขึ้นตรงนี้ทันที</p>
        </Gap>
      )}

      {state === "locked" && (
        <Gap>
          <Image src="/icons/lock.svg" alt="" width={24} height={24} />
          <h1 className={gapTitle}>
            {number === questions.length ? "ข้อสุดท้าย" : "ข้อนี้"}เปิด
            {/^\d/.test(status(hint)) ? "วันที่ " : ""}
            {status(hint)}
          </h1>
        </Gap>
      )}

      <div className="mt-auto pt-8 pb-2">
        <div role="alert" className="mb-2 flex justify-center empty:hidden">
          {problem && problem !== signedOut && <ErrorText>{problem}</ErrorText>}
        </div>
        {state === "new" ? (
          <button
            type="button"
            disabled={opening}
            className={`${mainButton} w-full`}
            onClick={open}
          >
            {opening ? "กำลังเปิด…" : "เปิดซองคำใบ้"}
          </button>
        ) : (
          state !== "locked" && (
            <Link
              href={`/buddy/messages?chat=${chat}`}
              className={`${mainButton} w-full`}
            >
              {state === "read" ? "ทักคู่เรื่องคำใบ้นี้" : "ทักไปทวงคำใบ้"}
            </Link>
          )
        )}
      </div>
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </>
  );
}
