import Image from "next/image";
import { Fragment } from "react";
import type { Unsent } from "@/lib/messages/outbox";
import type { Message } from "@/lib/messages/schema";
import { dayOf, timeOf } from "@/lib/messages/time";

// The paper is 4px larger than the bubble on every side, as in the design.
const paper =
  "-m-1 block w-fit max-w-[294px] px-[23px] py-3.5 text-left wrap-anywhere whitespace-pre-wrap";
const meta = "mt-0.5 px-2.5 text-sm leading-[22px] text-ink-muted";

const notShown = {
  hidden: "ข้อความนี้ถูกซ่อน หลัง Admin ตรวจแล้ว",
  reported: "คุณรายงานข้อความนี้แล้ว ซ่อนไว้ให้ก่อน ระหว่างรอ Admin ตรวจ",
};

function Bubble({
  message: { body, sent_at, is_mine, status },
  partner,
  onPick,
}: {
  message: Message;
  partner: string;
  /** Set while the partner's messages can be picked. */
  onPick?: () => void;
}) {
  if (status !== "shown") {
    return (
      <p
        className={`flex min-h-[70px] w-[300px] items-center gap-2 rounded-[10px] border-2 border-dashed border-[#b9a3a8] px-3.5 py-2 text-center text-[15px] leading-[23px] text-ink-muted ${is_mine ? "self-end" : ""}`}
      >
        <Image
          src="/icons/eye-slash.svg"
          alt=""
          width={20}
          height={20}
          className="shrink-0"
        />
        <span className="flex-1">{notShown[status]}</span>
      </p>
    );
  }
  if (is_mine) {
    return (
      <div className="flex flex-col items-end">
        <p className={`${paper} surface-paper-blush`}>
          <span className="sr-only">คุณ: </span>
          {body}
        </p>
        <p className={meta}>{timeOf(sent_at)}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start">
      {onPick ? (
        <button
          type="button"
          aria-label={`รายงานข้อความ ${body}`}
          className={`${paper} cursor-pointer outline-2 outline-navy surface-paper outline-dashed focus-visible:outline-solid`}
          onClick={onPick}
        >
          {body}
        </button>
      ) : (
        <p className={`${paper} surface-paper`}>{body}</p>
      )}
      <p className={meta}>
        {partner} {timeOf(sent_at)}
      </p>
    </div>
  );
}

/** Oldest first, with the day where it changes. */
export function Bubbles({
  messages,
  today,
  partner,
  onPick,
}: {
  messages: Message[];
  today: string;
  partner: string;
  onPick?: (message: Message) => void;
}) {
  return messages.map((message, index) => {
    const day = dayOf(message.sent_at);
    const before = messages[index - 1];
    // A chat that only has messages of today needs no days.
    const newDay = before ? dayOf(before.sent_at) !== day : day !== today;
    return (
      <Fragment key={message.id}>
        {newDay && (
          <li className="self-center px-3 text-sm leading-[22px] text-ink-muted">
            {day === today ? "วันนี้" : day}
          </li>
        )}
        <li className="flex flex-col">
          <Bubble
            message={message}
            partner={partner}
            onPick={onPick && (() => onPick(message))}
          />
        </li>
      </Fragment>
    );
  });
}

/** What is on its way, faint, and what did not arrive. */
export function UnsentBubble({
  item,
  onAgain,
}: {
  item: Unsent;
  /** Left out when nothing can be sent any more. */
  onAgain?: () => void;
}) {
  if (item.state !== "failed") {
    return (
      <li
        className={`flex flex-col items-end ${item.state === "sending" ? "opacity-60" : ""}`}
      >
        <p className={`${paper} surface-paper-blush`}>
          <span className="sr-only">คุณ: </span>
          {item.body}
        </p>
        <p className={meta}>{item.state === "sending" ? "กำลังส่ง…" : "ส่งแล้ว"}</p>
      </li>
    );
  }
  return (
    <li className="flex flex-col items-end">
      <p className={`${paper} surface-paper-cream`}>
        <span className="sr-only">คุณ: </span>
        {item.body}
      </p>
      <p className="mt-[3px] flex min-h-11 items-center gap-1.5 px-1.5 text-[15px] leading-[22px] font-semibold text-danger">
        <Image src="/icons/warning-circle.svg" alt="" width={20} height={20} />
        {item.problem ?? "ยังไม่ได้ส่ง"}
        {onAgain && (
          <button
            type="button"
            className="min-h-11 underline"
            onClick={onAgain}
          >
            แตะเพื่อส่งอีกครั้ง
          </button>
        )}
      </p>
    </li>
  );
}
