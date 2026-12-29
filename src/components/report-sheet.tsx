"use client";

import { useId, useState, useTransition } from "react";
import { type Reason, reasons } from "@/lib/reports";
import { Sheet } from "./sheet";
import { Choice, ErrorText, mainButton, quietButton } from "./ui";

/** Asks why, over the messages. Closing it any way reports nothing. */
export function ReportSheet({
  title = "รายงานข้อความนี้",
  text,
  note,
  maxDetails,
  textClassName = "px-[18px] py-3",
  choiceClassName,
  onReport,
  onClose,
}: {
  title?: string;
  /** The message, or what to say when it has no words. */
  text: string;
  /** Who will see the report. */
  note: React.ReactNode;
  /** Lets people add something in their own words, up to this long. */
  maxDetails?: number;
  textClassName?: string;
  choiceClassName?: string;
  /** Returns an error message to show, or nothing when it worked. */
  onReport: (reason: Reason, details?: string) => Promise<string | undefined>;
  onClose: () => void;
}) {
  const id = useId();
  const [reason, setReason] = useState<Reason>();
  const [details, setDetails] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sending, startSending] = useTransition();
  const asksDetails = maxDetails !== undefined && reason === "other";

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason) {
      setProblem("เลือกเหตุผลก่อนส่งรายงาน");
      return;
    }
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await onReport(
          reason,
          (asksDetails && details.trim()) || undefined,
        );
      } catch {
        refused = "เน็ตหลุดระหว่างส่ง ลองอีกครั้ง";
      }
      // Together with the new data from the server.
      startSending(() => (refused ? setProblem(refused) : onClose()));
    });
  }

  return (
    <Sheet title={title} locked={sending} onClose={onClose}>
      <form noValidate onSubmit={submit}>
        <div className={`mt-2 w-fit max-w-full surface-paper ${textClassName}`}>
          <p className="line-clamp-3 wrap-anywhere">{text}</p>
        </div>
        <fieldset disabled={sending} className="mt-4 flex flex-col gap-1">
          <legend className="sr-only">เหตุผล</legend>
          {reasons.map((item) => (
            <Choice
              key={item.id}
              name={`${id}-reason`}
              className={choiceClassName}
              checked={reason === item.id}
              onChange={() => {
                setProblem(undefined);
                setReason(item.id);
              }}
            >
              {item.label}
            </Choice>
          ))}
          {asksDetails && (
            <label className="mt-2 flex flex-col gap-1 leading-6 font-bold">
              เล่าให้ฟังได้ ถ้าอยากบอก
              <textarea
                rows={2}
                maxLength={maxDetails}
                value={details}
                className="w-full surface-outline bg-surface px-3.5 py-2 leading-7 font-medium outline-none"
                onChange={(event) => setDetails(event.target.value)}
              />
            </label>
          )}
        </fieldset>
        <p className="mt-2 text-sm leading-[22px] text-ink-muted">{note}</p>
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
    </Sheet>
  );
}
