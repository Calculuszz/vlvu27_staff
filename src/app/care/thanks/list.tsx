"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ReportSheet } from "@/components/report-sheet";
import type { ReceivedThanks } from "@/lib/thanks/schema";
import { reportThanks } from "./actions";
import { Attached } from "./attached";

const papers = [
  "surface-paper-cream",
  "surface-paper-blush",
  "surface-paper-mist",
  "surface-paper",
];
/** On every other card, as in the design. */
const tapes = ["/textures/washi-dot.png", "/textures/washi.png"];

export function ThanksList({ messages }: { messages: ReceivedThanks[] }) {
  const [reporting, setReporting] = useState<ReceivedThanks>();
  const list = useRef<HTMLUListElement>(null);

  return (
    <>
      <ul
        ref={list}
        tabIndex={-1}
        aria-label="ข้อความถึงคุณ"
        className="-mx-2.5 mt-3 flex flex-col gap-3.5 outline-none"
      >
        {messages.map((item, index) => (
          <li
            key={item.id}
            className={`relative flex items-center gap-2 py-6 pr-3 pl-[25px] ${papers[index % papers.length]}`}
          >
            {index % 2 === 0 && (
              <Image
                src={tapes[(index / 2) % tapes.length]!}
                alt=""
                width={92}
                height={28}
                className="absolute -top-1 -right-2.5 rotate-20 opacity-94 drop-shadow-[0_2px_2px_#3a223047]"
              />
            )}
            {item.status === "reported" ? (
              <p className="py-1">
                <b className="block">คุณรายงานข้อความนี้แล้ว</b>
                ซ่อนไว้ให้ก่อน ระหว่างรอผู้ดูแลตรวจ
              </p>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  {item.message && (
                    <p className="font-hand text-[19px] leading-[31px] wrap-break-word whitespace-pre-line">
                      {item.message}
                    </p>
                  )}
                  <Attached {...item} />
                  <p className="text-[15px] leading-6">
                    จาก {item.sender_name ?? "ไม่ระบุชื่อ"}
                  </p>
                  {item.status === "cleared" && (
                    <p className="text-sm leading-[22px] text-ink-muted">
                      ผู้ดูแลตรวจแล้ว ไม่พบปัญหา
                    </p>
                  )}
                </div>
                {item.status === "new" && (
                  <button
                    type="button"
                    aria-label={`รายงานข้อความจาก ${item.sender_name ?? "ไม่ระบุชื่อ"}`}
                    className="grid size-11 shrink-0 place-items-center rounded-control outline-navy focus-visible:outline-2"
                    onClick={() => setReporting(item)}
                  >
                    <Image
                      src="/icons/flag.svg"
                      alt=""
                      width={20}
                      height={20}
                    />
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {reporting && (
        <ReportSheet
          text={
            reporting.message ||
            (reporting.has_picture ? "(รูปไม่มีข้อความ)" : "(เพลงไม่มีข้อความ)")
          }
          note="Admin Mental Health จะเห็นข้อความ รูปหรือเพลงที่แนบมา กับเหตุผล แต่ไม่เห็นว่าใครรายงาน"
          onReport={(reason) => reportThanks({ id: reporting.id, reason })}
          onClose={() => {
            setReporting(undefined);
            // The button that opened this may be gone by now.
            list.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
