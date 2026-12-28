"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { type ReceivedThanks, type Reason, reasons } from "@/lib/thanks/schema";
import { ErrorText, mainButton } from "../admin/surveys/ui";
import { Choice, quietButton } from "../ui";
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

/** Asks why, over the list. Closing it any way reports nothing. */
function ReportSheet({
  message,
  onClose,
}: {
  message: ReceivedThanks;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<Reason>();
  const [problem, setProblem] = useState<string>();
  const [sending, startSending] = useTransition();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setProblem("เลือกเหตุผลก่อนส่งรายงาน");
      return;
    }
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await reportThanks({ id: message.id, reason });
      } catch {
        refused = "เน็ตหลุดระหว่างส่ง ลองอีกครั้ง";
      }
      // Together with the new data from the server.
      startSending(() => (refused ? setProblem(refused) : onClose()));
    });
  }

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-labelledby="report-title"
      className="mx-auto mt-auto mb-0 max-h-dvh w-full max-w-[480px] overflow-y-auto bg-transparent text-ink drop-shadow-[0_-6px_14px_#3a223033] backdrop:bg-[#3a22308c] sm:mb-auto"
      onCancel={(event) => {
        // Closing now would hide whether it worked.
        if (sending) event.preventDefault();
      }}
      onClose={onClose}
    >
      <div className="h-12 bg-[url(/textures/sheet-top.png)] bg-size-[100%_100%]" />
      <form
        noValidate
        className="-mt-1 bg-[#fffdf8] px-5 pb-6"
        onSubmit={submit}
      >
        <h2 id="report-title" className="text-[25px] leading-[38px] font-bold">
          รายงานข้อความนี้
        </h2>
        <p className="mt-2 line-clamp-3 w-fit max-w-full px-[18px] py-3 wrap-break-word surface-paper">
          {message.message ||
            (message.has_picture ? "(รูปไม่มีข้อความ)" : "(เพลงไม่มีข้อความ)")}
        </p>
        <fieldset disabled={sending} className="mt-4 flex flex-col gap-1">
          <legend className="sr-only">เหตุผล</legend>
          {reasons.map(({ id, label }) => (
            <Choice
              key={id}
              name="reason"
              checked={reason === id}
              onChange={() => {
                setProblem(undefined);
                setReason(id);
              }}
            >
              {label}
            </Choice>
          ))}
        </fieldset>
        <p className="mt-2 text-sm leading-[22px] text-ink-muted">
          Admin Mental Health จะเห็นข้อความ รูปหรือเพลงที่แนบมา กับเหตุผล
          แต่ไม่เห็นว่าใครรายงาน
        </p>
        <div role="alert" className="mt-1 flex empty:hidden">
          {problem && <ErrorText>{problem}</ErrorText>}
        </div>
        <div className="mt-3 flex flex-col items-center gap-1">
          <button
            type="submit"
            disabled={sending}
            className={`${mainButton} w-full`}
          >
            {sending ? "กำลังส่ง…" : "ส่งรายงาน"}
          </button>
          <button
            type="button"
            disabled={sending}
            className={quietButton}
            onClick={onClose}
          >
            ยกเลิก
          </button>
        </div>
      </form>
    </dialog>
  );
}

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
          message={reporting}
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
