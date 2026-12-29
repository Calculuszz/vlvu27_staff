"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  ErrorText,
  mainButton,
  plainButton,
  quietButton,
} from "@/components/ui";
import type { OpenRequest } from "@/lib/support/data";
import { cancelSupportRequest } from "./actions";
import { SupportForm } from "./form";
import { Hotline } from "./ui";

const hr = <span className="font-head font-bold">HR</span>;
const sticker = "relative h-auto drop-shadow-[0_2px_2px_#3a223047]";

/** Each step replaces the last, so this tells screen readers where they are. */
function Title({
  focus = true,
  children,
}: {
  focus?: boolean;
  children: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className="text-[34px] leading-[48px] font-bold outline-none"
    >
      {children}
    </h1>
  );
}

function Sent({ onShow }: { onShow: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative -mx-6 flex h-[270px] items-center pl-12">
        <div className="absolute inset-y-4 right-24 -left-10 -rotate-4 surface-paper-lilac" />
        <Image
          src="/headphones.png"
          alt=""
          width={206}
          height={204}
          loading="eager"
          className={`idle-sway ${sticker} -rotate-8`}
        />
      </div>
      <div className="mt-8">
        <Title>{hr} ได้รับคำขอแล้ว</Title>
        <p>จะติดต่อกลับภายใน 2 วันทำการ ตามช่องทางที่คุณเลือก</p>
      </div>
      <div className="my-8 flex items-center justify-between gap-4">
        <p className="leading-[25px]">ระหว่างรอ ถ้ารู้สึกไม่ไหว โทรได้ตลอด</p>
        <Hotline />
      </div>
      <div className="mt-auto flex flex-col items-center gap-1">
        <Link href="/care" className={`${mainButton} w-full`}>
          กลับไปหน้าแรก
        </Link>
        <button type="button" className={quietButton} onClick={onShow}>
          ดูคำขอของฉัน
        </button>
      </div>
    </div>
  );
}

function Cancelled({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      <Hotline className="self-end" />
      <div>
        <Title>ยกเลิกคำขอแล้ว</Title>
        <p>เราลบข้อมูลที่คุณส่งไว้แล้ว อยากคุยเมื่อไรก็ส่งใหม่ได้เสมอ</p>
      </div>
      <div className="mt-auto flex flex-col items-center gap-1">
        <Link href="/care" className={`${mainButton} w-full`}>
          กลับไปหน้าแรก
        </Link>
        <button type="button" className={quietButton} onClick={onAgain}>
          ส่งคำขอใหม่
        </button>
      </div>
    </div>
  );
}

function Step({
  done = false,
  title,
  children,
}: {
  done?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-4">
      <Image
        src={`/textures/crayon-${done ? "check" : "ring"}.png`}
        alt={done ? "เสร็จแล้ว" : "รออยู่"}
        width={28}
        height={28}
        className="mt-0.5 size-7 shrink-0 object-contain"
      />
      <div className="leading-[25px]">
        <p className="font-bold">{title}</p>
        <p>{children}</p>
      </div>
    </li>
  );
}

const nextStep = {
  line: "ติดต่อกลับทาง LINE",
  instagram: "ติดต่อกลับทาง IG",
};

function Progress({ request }: { request: OpenRequest }) {
  const { requested, opened, contacted, overdue, due, channel } = request;
  return (
    <ol className="relative -mx-1 mt-8 flex flex-col gap-3.5 px-5 py-6 surface-paper">
      <Step done title="ส่งคำขอแล้ว">
        {requested}
      </Step>
      {opened && (
        <Step done title="HR เปิดอ่านแล้ว">
          {opened}
        </Step>
      )}
      {overdue && (
        <Step done title="ขึ้นเตือน HR คนสำรองแล้ว">
          เพราะเลยกำหนด{due}
        </Step>
      )}
      {contacted ? (
        <Step done title={nextStep[channel]}>
          {contacted}
        </Step>
      ) : (
        <Step title={nextStep[channel]}>
          {overdue ? "ยังรอ HR ติดต่อ" : `ภายใน${due}`}
        </Step>
      )}
    </ol>
  );
}

function Status({
  request,
  focus,
  onEdit,
  onCancelled,
}: {
  request: OpenRequest;
  focus: boolean;
  onEdit: () => void;
  onCancelled: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [cancelling, startCancelling] = useTransition();

  function cancel() {
    startCancelling(async () => {
      try {
        const refused = await cancelSupportRequest();
        startCancelling(() => (refused ? setProblem(refused) : onCancelled()));
      } catch {
        startCancelling(() => setProblem("เชื่อมต่อไม่ได้ ลองอีกครั้ง"));
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative flex items-start justify-between pt-4">
        <div className="absolute -top-3 -right-16 -bottom-6 left-[122px] rotate-4 surface-paper-lilac" />
        <div className="relative">
          <Title focus={focus}>
            {request.overdue ? (
              <>
                {hr} ติดต่อ
                <br />
                ช้ากว่ากำหนด
              </>
            ) : (
              <>
                {hr} กำลังดูแล
                <br />
                คำขอของคุณ
              </>
            )}
          </Title>
        </div>
        <Image
          src="/headphones.png"
          alt=""
          width={140}
          height={139}
          loading="eager"
          className={`idle-sway ${sticker} -mr-2 w-[140px] min-w-0 shrink`}
        />
      </div>
      <Progress request={request} />
      <div className="my-8 flex items-center justify-between gap-4">
        <p className="leading-[25px]">
          {request.overdue
            ? "ถ้ารอไม่ไหว โทรได้เลย ไม่ต้องรอ HR"
            : "ถ้าเร่งด่วน โทรได้ตลอด 24 ชั่วโมง"}
        </p>
        <Hotline />
      </div>
      <div className="mt-auto flex flex-col items-center gap-1">
        <div role="alert">{problem && <ErrorText>{problem}</ErrorText>}</div>
        {asking ? (
          <>
            <p className="mb-2 text-center">
              ยกเลิกแล้วเราจะลบข้อมูลที่ส่งไว้ทันที และ HR จะไม่ติดต่อกลับ
            </p>
            <button
              type="button"
              autoFocus
              disabled={cancelling}
              className={`${plainButton} w-full`}
              onClick={() => setAsking(false)}
            >
              เก็บคำขอไว้
            </button>
            <button
              type="button"
              disabled={cancelling}
              className={quietButton}
              onClick={cancel}
            >
              {cancelling ? "กำลังยกเลิก…" : "ยืนยันยกเลิกและลบ"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`${plainButton} w-full`}
              onClick={onEdit}
            >
              แก้ช่องทางติดต่อ
            </button>
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setProblem(undefined);
                setAsking(true);
              }}
            >
              ยกเลิกคำขอ
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function Support({ request }: { request: OpenRequest | null }) {
  const [view, setView] = useState<
    "start" | "edit" | "sent" | "cancelled" | "back"
  >("start");

  // Next.js hides a page on navigation and keeps its state. Coming back shows
  // where the request is now, while a change that was not saved is still there.
  useLayoutEffect(
    () => () => setView((current) => (current === "edit" ? current : "start")),
    [],
  );

  if (view === "sent") return <Sent onShow={() => setView("back")} />;
  if (view === "cancelled") {
    return <Cancelled onAgain={() => setView("back")} />;
  }
  if (request && view !== "edit") {
    return (
      <Status
        request={request}
        focus={view === "back"}
        onEdit={() => setView("edit")}
        onCancelled={() => setView("cancelled")}
      />
    );
  }
  return (
    <SupportForm
      request={request}
      onSent={() => setView(request ? "back" : "sent")}
      onBack={request ? () => setView("back") : undefined}
    />
  );
}
