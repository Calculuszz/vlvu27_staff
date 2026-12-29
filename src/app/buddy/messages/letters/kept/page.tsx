import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { arrow, mainButton, Notice, Page } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { listLetters } from "@/lib/letters/data";
import type { Envelope } from "@/lib/letters/schema";
import { dayName } from "@/lib/letters/when";
import { listChats } from "@/lib/messages/data";
import { partnerName, partnerRole } from "@/lib/messages/schema";
import { buddyTabs } from "../../../tabs";
import { ClosedEnvelope, OpenEnvelope } from "../pictures";

export const metadata: Metadata = { title: "จดหมายที่เก็บไว้ | Vid Luv Vid U" };

const notShown = { reported: "คุณรายงานฉบับนี้แล้ว", hidden: "ถูกซ่อนหลัง Admin ตรวจ" };

function List({
  title,
  letters,
  names,
}: {
  title: string;
  letters: Envelope[];
  /** What to call the partner of each pair. */
  names: Map<string, string>;
}) {
  if (letters.length === 0) return null;
  return (
    <section className="not-first:mt-6">
      <h2 className="text-[21px] leading-8 font-bold">{title}</h2>
      <ul className="-mx-3.5 mt-1 flex flex-col">
        {letters.map((letter) => {
          const waits = letter.is_open === false;
          const from = letter.signed_as ?? partnerRole(letter.my_role);
          return (
            <li key={letter.id}>
              <Link
                href={`/buddy/messages/letters/${letter.id}`}
                className={`flex min-h-[86px] items-center gap-3.5 px-5 py-3.5 ${waits ? "surface-paper-blush" : "surface-paper"}`}
              >
                <span className="grid w-14 shrink-0 place-items-center">
                  {waits ? (
                    <ClosedEnvelope className="w-14 -rotate-4" />
                  ) : (
                    <OpenEnvelope className="w-11 -rotate-4" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-7 font-bold wrap-anywhere">
                    {letter.is_mine
                      ? `ถึง ${names.get(letter.pair_id) ?? partnerRole(letter.my_role)}`
                      : `จาก ${from}`}
                  </span>
                  <span className="block text-sm leading-[22px] text-ink-muted">
                    {letter.is_mine ? "ส่ง" : "มาถึง"}
                    {dayName(letter.sent_at)}
                    {letter.status !== "shown"
                      ? ` · ${notShown[letter.status]}`
                      : waits && " · ยังไม่ได้เปิด"}
                  </span>
                </span>
                {arrow}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Kept() {
  await requireAlias("/buddy/messages/letters/kept");
  const [chats, letters] = await Promise.all([listChats(), listLetters()]);
  const names = new Map(chats.map((chat) => [chat.id, partnerName(chat)]));
  if (letters.length === 0) {
    return (
      <Notice
        title="ยังไม่มีจดหมาย"
        main={{ href: "/buddy/messages/letters", label: "กลับไปที่จดหมายลับ" }}
      >
        จดหมายที่ได้รับและที่คุณส่งจะเก็บไว้ในหน้านี้
      </Notice>
    );
  }
  return (
    <>
      <h1 className="sr-only">จดหมายที่เก็บไว้</h1>
      <List
        title="ที่ได้รับ"
        letters={letters
          .filter(({ is_mine }) => !is_mine)
          // What was not opened yet comes first.
          .toSorted((a, b) => Number(a.is_open) - Number(b.is_open))}
        names={names}
      />
      <List
        title="ที่คุณส่ง"
        letters={letters.filter(({ is_mine }) => is_mine)}
        names={names}
      />
      {chats.some(({ state }) => state === "open") && (
        <div className="mt-auto pt-8">
          <Link href="/buddy/messages/letters/new" className={mainButton}>
            เขียนจดหมายลับ
          </Link>
        </div>
      )}
    </>
  );
}

export default function KeptLettersPage() {
  return (
    <Page
      title="จดหมายที่เก็บไว้"
      back={{ href: "/buddy/messages/letters", label: "กลับไปที่จดหมายลับ" }}
      tabs={buddyTabs}
    >
      <Suspense fallback={<Loading />}>
        <Kept />
      </Suspense>
    </Page>
  );
}
