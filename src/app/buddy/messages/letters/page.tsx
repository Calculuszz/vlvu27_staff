import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { mainButton, Notice, plainButton } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { listLetters } from "@/lib/letters/data";
import type { Envelope } from "@/lib/letters/schema";
import { dayName } from "@/lib/letters/when";
import { listChats } from "@/lib/messages/data";
import { MessagesFrame } from "../frame";
import { OpenButton } from "./open-button";
import { ClosedEnvelope, OpenEnvelope } from "./pictures";

export const metadata: Metadata = { title: "จดหมายลับ | Vid Luv Vid U" };

/** The envelope that waits longest, over the ones that were opened. */
function Waiting({
  letter,
  more,
  sayWho,
}: {
  letter: Envelope;
  /** How many others wait. */
  more: number;
  /** For people with a buddy and a budder: which of them it came from. */
  sayWho: boolean;
}) {
  return (
    <section className="-mt-7">
      <div aria-hidden className="relative h-[360px]">
        <OpenEnvelope className="absolute top-[56px] left-[calc(50%-241px)] w-[190px] -rotate-16" />
        <OpenEnvelope className="absolute top-[36px] left-[calc(50%+31px)] w-[190px] rotate-14" />
        <ClosedEnvelope className="absolute top-[98px] left-[calc(50%-173px)] w-[346px] -rotate-4" />
      </div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-[22px]">
            มาถึง{dayName(letter.sent_at)}
            {sayWho &&
              ` จาก ${letter.my_role === "buddy" ? "Budder" : "Buddy"}`}
          </p>
          <h1 className="text-[21px] leading-8 font-bold wrap-anywhere">
            จาก {letter.signed_as}
          </h1>
          {more > 0 && (
            <p className="text-sm leading-[22px]">ยังมีอีก {more} ซองที่ยังไม่ได้เปิด</p>
          )}
        </div>
        <OpenButton
          id={letter.id}
          className="-mt-2 -mr-3 w-40 shrink-0 max-[360px]:w-32"
        />
      </div>
    </section>
  );
}

function NothingNew({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="-mt-7">
      <div aria-hidden className="relative h-[289px]">
        <div className="absolute top-[34px] left-[calc(50%-61px)] h-[225px] w-[332px] rotate-5 surface-paper-lilac" />
        <OpenEnvelope className="absolute top-[16px] left-[calc(50%-139px)] w-[270px] -rotate-5" />
      </div>
      <div className="relative -mx-3.5 min-h-[145px] px-[26px] pt-[34px] pb-[33px] surface-paper">
        <h1 className="text-[28px] leading-10 font-bold">{title}</h1>
        <p className="mt-[7px]">{children}</p>
      </div>
    </section>
  );
}

async function Letters() {
  await requireAlias("/buddy/messages/letters");
  const [chats, letters] = await Promise.all([listChats(), listLetters()]);
  if (chats.length === 0) {
    return (
      <Notice
        title="ยังไม่มีคู่ของคุณ"
        main={{ href: "/", label: "กลับไปหน้า Overview" }}
      >
        HR กำลังจับคู่ให้ เมื่อเรียบร้อยแล้วจดหมายลับจะเปิดในหน้านี้
      </Notice>
    );
  }

  const canWrite = chats.some(({ state }) => state === "open");
  const waiting = letters.filter(
    ({ is_open, status }) => is_open === false && status === "shown",
  );
  const next = waiting.at(-1);
  const kept = letters.length - waiting.length;
  const gotAny = letters.some(({ is_mine }) => !is_mine);
  return (
    <>
      {next ? (
        <Waiting
          key={next.id}
          letter={next}
          more={waiting.length - 1}
          sayWho={chats.length > 1}
        />
      ) : gotAny ? (
        <NothingNew title="เปิดครบทุกซองแล้ว">
          ซองใหม่จากคู่ของคุณจะมาอยู่ตรงนี้
        </NothingNew>
      ) : (
        <NothingNew title="กล่องนี้ยังว่างอยู่">
          ยังไม่มีซองจากคู่ของคุณ
          {canWrite && kept === 0 && " เริ่มเขียนก่อนก็ได้"}
        </NothingNew>
      )}
      <div
        className={`flex flex-col gap-1.5 ${next ? "pt-[37px]" : kept > 0 ? "pt-6" : "pt-[71px]"}`}
      >
        {(kept > 0 || waiting.length > 1) && (
          <Link
            href="/buddy/messages/letters/kept"
            className="flex min-h-[58px] items-center gap-3 border-t-2 border-[#c9a9ae] font-bold"
          >
            <Image
              src="/envelope-open.png"
              alt=""
              width={36}
              height={37}
              className="h-auto"
            />
            <span className="flex-1">
              {kept > 0 ? `เก็บไว้ ${kept} ฉบับ` : "ดูทุกซอง"}
            </span>
            <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
          </Link>
        )}
        {canWrite ? (
          <Link
            href="/buddy/messages/letters/new"
            className={next ? plainButton : mainButton}
          >
            <Image src="/icons/note-pencil.svg" alt="" width={24} height={24} />
            {letters.length === 0 ? "เขียนซองแรก" : "เขียนจดหมายลับ"}
          </Link>
        ) : (
          <p className="mt-2 text-center text-sm leading-[22px] text-ink-muted">
            ตอนนี้ไม่มีคู่ที่ส่งจดหมายหาได้ แต่อ่านฉบับเก่าได้
          </p>
        )}
      </div>
    </>
  );
}

export default function LettersPage() {
  return (
    <MessagesFrame current="letters" title="จดหมายลับ" scrolls>
      <div className="flex flex-1 flex-col pt-7">
        <Suspense fallback={<Loading />}>
          <Letters />
        </Suspense>
      </div>
    </MessagesFrame>
  );
}
