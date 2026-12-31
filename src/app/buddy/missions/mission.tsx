"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { PaperBits } from "@/components/paper-bits";
import { Rolling } from "@/components/rolling";
import { scenePaper } from "@/components/scene";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { ConfirmTicket } from "@/components/ticket";
import { ErrorText, mainButton, quietButton, sticker } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import {
  missionsHref,
  type MissionState,
  type MyMission,
  NEXT,
  stepsOf,
} from "@/lib/missions/mine";
import { signedOut } from "@/lib/staff/messages";
import { shortDay } from "@/lib/support/days";
import { confirmMission, unconfirmMission } from "./actions";
import { TapeOnPaper } from "./parts";

type MissionProps = {
  mission: MyMission;
  state: MissionState;
  /** The ID of the pair. Missing while the visitor has none. */
  chat?: string;
  /** The letters of the visitor and the partner, for the tape. */
  letters: { me: string; partner: string };
};

/** What a screen reader hears when the state changes on an open page. */
const news: Partial<Record<MissionState, string>> = {
  todo: "ถอนการยืนยันแล้ว",
  "my-turn": "คู่ของคุณยืนยันแล้ว เหลือคุณอีกคน",
  waiting: "คุณยืนยันแล้ว เหลือคู่ของคุณอีกคน",
  done: "ภารกิจสำเร็จ",
  missed: "ภารกิจนี้หมดเวลาแล้ว",
};

/** The rubber stamp on the paper of a mission that is done. */
const Stamp = ({ isNew }: { isNew: boolean }) => (
  <span
    aria-hidden
    className={`absolute right-4 bottom-3.5 -rotate-9 rounded-[9px] border-[3px] border-danger px-2.5 pt-px font-head text-xl leading-8 font-bold text-danger opacity-85 mix-blend-multiply outline-1 -outline-offset-[6px] outline-danger ${isNew ? "motion-safe:animate-stamp" : ""}`}
  >
    สำเร็จ
  </span>
);

function Done({
  mission: { points, streakPoints },
  isNew,
}: {
  mission: MyMission;
  isNew: boolean;
}) {
  return (
    <div className="relative -mx-2.5 mt-3 flex min-h-[135px] items-center gap-2 py-7 pr-4 pl-2 surface-paper-sun">
      <Image
        src="/star.png"
        alt=""
        width={220}
        height={218}
        loading="eager"
        className={`${sticker} mx-[5px] -my-3 w-20 shrink-0 -rotate-10 ${isNew ? "motion-safe:animate-land" : "idle-twinkle"}`}
      />
      <p className="mt-1 min-w-0 self-start text-[15px] leading-[23px]">
        <b className="block text-[21px] leading-7">
          ภารกิจสำเร็จ ได้{" "}
          <span className="font-head font-bold">
            <Rolling
              value={points + streakPoints}
              from={isNew ? 0 : undefined}
            />
          </span>{" "}
          คะแนน
        </b>
        <span className="mt-0.5 block">
          {streakPoints > 0
            ? `ทำครบทั้งคู่ ${points} และทำต่อเนื่อง ${streakPoints}`
            : "ทำครบทั้งคู่"}
        </span>
      </p>
      <Stamp isNew={isNew} />
      {isNew && <PaperBits className="right-14 bottom-7 z-3 [--wait:0.84s]" />}
    </div>
  );
}

function Missed({ chat }: { chat?: string }) {
  return (
    <>
      <div className={`${scenePaper} mt-3.5 py-[30px]`}>
        <h2 className="text-[25px] leading-9 font-bold">ภารกิจนี้หมดเวลาแล้ว</h2>
        <p className="mt-2">
          ยืนยันไม่ครบสองคนเลยไม่ได้คะแนน ถ้าทำแล้วแต่ลืมกด ทัก HR ได้
        </p>
        <p className="mt-[7px] text-sm leading-[22px] text-ink-muted">
          {hrContact ? (
            <a href={hrContact.href} className="underline">
              {hrContact.label}
            </a>
          ) : (
            "กำลังรอช่องทางจาก HR"
          )}
        </p>
      </div>
      <Link
        href={missionsHref({ chat, mission: NEXT })}
        className={`${mainButton} mt-[67px]`}
      >
        ดูภารกิจถัดไป
      </Link>
    </>
  );
}

function Steps({ details }: { details: string }) {
  const steps = stepsOf(details);
  return (
    <section className="-mx-1.5 px-[18px] pt-[51px] pb-[25px] surface-page">
      <h2 className="pl-1 leading-6 font-bold">ทำยังไง</h2>
      {steps.length > 1 ? (
        <ol className="mt-1 flex flex-col gap-1">
          {steps.map((step, index) => (
            <li key={index} className="flex">
              <span aria-hidden className="w-[26px] shrink-0">
                {index + 1}.
              </span>
              <span className="min-w-0 wrap-anywhere">{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 pl-1 wrap-anywhere">{steps[0]}</p>
      )}
    </section>
  );
}

function MissionView({ mission, state, chat, letters }: MissionProps) {
  const router = useRouter();
  const [busy, startWork] = useTransition();
  const [problem, setProblem] = useState<string>();
  /** The state that the page opened with. */
  const [before] = useState(state);
  const heading = useRef<HTMLHeadingElement>(null);
  const changed = state !== before;

  // The partner may have confirmed, or the day may be over, in the meantime.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [router]);

  // The button that was pressed is gone with the old state.
  useEffect(() => {
    if (changed && document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [changed, state]);

  const run = (action: typeof confirmMission) => {
    if (!chat) return;
    setProblem(undefined);
    startWork(async () => {
      const result = await action({ mission: mission.id, chat }).catch(
        () => "ส่งไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง",
      );
      startWork(() => setProblem(result));
    });
  };

  const { byMe, byPartner } = mission;
  const late = state === "missed" && "ไม่ได้ยืนยัน";
  const total = mission.points + mission.streakPoints;
  const errorText = problem && problem !== signedOut && (
    <div role="alert" className="mt-2 flex justify-center">
      <ErrorText>{problem}</ErrorText>
    </div>
  );
  return (
    <div
      className={`-mt-[17px] flex flex-col ${changed && state === "done" ? "motion-safe:animate-thud" : ""}`}
    >
      <p>
        {mission.kind === "special" ? "ภารกิจพิเศษ" : `สัปดาห์ที่ ${mission.weekNo}`}{" "}
        {mission.open ? "ทำได้ถึง" : "ปิดเมื่อ"} {shortDay(mission.endsOn)}
      </p>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-[28px] leading-[42px] font-bold wrap-anywhere outline-none"
      >
        {mission.title}
      </h1>
      <div className="mt-2.5">
        <TapeOnPaper
          title={mission.title}
          me={{ letter: letters.me, on: byMe }}
          partner={{ letter: letters.partner, on: byPartner }}
          playing={changed && state === "done"}
        />
      </div>
      <ul className="-mx-1 mt-3 grid grid-cols-2 gap-2.5 max-[380px]:gap-1.5">
        <ConfirmTicket who="me" on={byMe}>
          {byMe ? "ยืนยันแล้ว" : late || "รอคุณยืนยัน"}
        </ConfirmTicket>
        <ConfirmTicket who="partner" on={byPartner}>
          {byPartner
            ? "ยืนยันแล้ว"
            : late || (state === "unpaired" ? "รอจับคู่" : "รอคู่ยืนยัน")}
        </ConfirmTicket>
      </ul>
      <p role="status" className="sr-only">
        {changed && news[state]}
      </p>

      {(state === "todo" || state === "my-turn") && (
        <div className="mt-4 mb-[22px] flex flex-col">
          <div className="-mx-1.5">
            <SendButton
              type="button"
              sending={busy}
              sendingText="กำลังยืนยัน…"
              onClick={() => run(confirmMission)}
            >
              ยืนยันว่าทำแล้ว
            </SendButton>
          </div>
          {errorText}
          <p className="mt-2 text-center text-sm leading-[22px] text-ink-muted">
            {state === "my-turn" && "คู่ของคุณรออยู่ "}
            ยืนยันครบทั้งสองคนถึงจะได้ {total} คะแนน
          </p>
        </div>
      )}
      {state === "waiting" && (
        <div className="mt-4 mb-[18px] flex flex-col">
          <p className="text-center">คุณยืนยันแล้ว เหลือคู่ของคุณอีกคน</p>
          <Link
            href={`/buddy/messages?chat=${chat}`}
            className={`${mainButton} -mx-1.5 mt-[7px]`}
          >
            ทักไปชวนในแชท
          </Link>
          <button
            type="button"
            disabled={busy}
            className={`${quietButton} mt-1 self-center`}
            onClick={() => run(unconfirmMission)}
          >
            {busy ? "กำลังถอน…" : "กดผิด ถอนการยืนยัน"}
          </button>
          {errorText}
        </div>
      )}
      {state === "unpaired" && (
        <p className="-mx-2.5 mt-3.5 mb-[18px] px-6 py-5 text-center surface-paper">
          HR กำลังจับคู่ให้ มีคู่แล้วจะยืนยันได้ที่นี่
        </p>
      )}
      {state === "done" && (
        <div className="mb-[9px]">
          <Done mission={mission} isNew={changed} />
        </div>
      )}
      {state === "missed" ? (
        <Missed chat={chat} />
      ) : (
        <Steps details={mission.details} />
      )}
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </div>
  );
}

/**
 * Next.js hides a page on navigation and keeps its state. Leaving this one
 * forgets what happened, so nothing is celebrated or reported twice.
 */
export function Mission(props: MissionProps) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((current) => current + 1), []);
  return <MissionView key={visit} {...props} />;
}
