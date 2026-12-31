import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import type { Unsent } from "@/lib/messages/outbox";
import { type Message, wordsOf } from "@/lib/messages/schema";
import { dayOf, timeOf } from "@/lib/messages/time";
import { type Held, useHold } from "./held-message";

// The paper is 4px larger than the bubble on every side, as in the design.
const paper =
  "-m-1 block w-fit max-w-[294px] px-[23px] py-3.5 text-left wrap-anywhere whitespace-pre-wrap";
/** Goes down a little under the finger, before it comes up. */
const holdable =
  "[-webkit-touch-callout:none] motion-safe:transition-[scale] motion-safe:duration-300 motion-safe:data-holding:scale-95 pointer-coarse:select-none";
const meta = "mt-0.5 px-2.5 text-sm leading-[22px] text-ink-muted";

const notShown = {
  hidden: "ข้อความนี้ถูกซ่อน หลัง Admin ตรวจแล้ว",
  reported: "คุณรายงานข้อความนี้แล้ว ซ่อนไว้ให้ก่อน ระหว่างรอ Admin ตรวจ",
};

/** A clip of Vid Love Tok. Only a way to it: a player in the chat would be slow. */
function ClipCard({
  id,
  caption,
  chat,
  plain,
}: {
  id: string;
  /** Empty when the clip was hidden since. */
  caption: string | null;
  chat: string;
  /** Not a link, inside something else that can be pressed. */
  plain: boolean;
}) {
  const card = "flex min-h-[66px] items-center gap-3";
  const content = (
    <>
      <Image
        src="/tok.png"
        alt=""
        width={45}
        height={50}
        className={`-rotate-6 ${caption ? "" : "opacity-55"}`}
      />
      <span className="min-w-0">
        <span className="block font-head text-[15px] leading-[23px] font-bold">
          Vid Love Tok
        </span>
        {caption ? (
          <b className="line-clamp-3 leading-6">{caption}</b>
        ) : (
          <span className="block text-[15px] leading-[23px]">คลิปนี้ดูไม่ได้แล้ว</span>
        )}
      </span>
    </>
  );
  if (!caption || plain) return <span className={card}>{content}</span>;
  return (
    <Link href={`/buddy/tok?clip=${id}&chat=${chat}`} className={card}>
      {content}
      <Image
        src="/icons/caret-right.svg"
        alt=""
        width={18}
        height={18}
        className="ml-auto shrink-0"
      />
    </Link>
  );
}

/** What a message says, also while it is held. */
function Content({
  message: { body, clip_id, clip_caption },
  chat,
  plain,
}: {
  message: Message;
  chat: string;
  plain: boolean;
}) {
  return (
    <>
      {clip_id && (
        <ClipCard
          id={clip_id}
          caption={clip_caption}
          chat={chat}
          plain={plain}
        />
      )}
      {body && <span className={clip_id ? "mt-1 block" : ""}>{body}</span>}
    </>
  );
}

/** The paper of a message that is held, in the same size as in the chat. */
export const HeldPaper = ({
  message,
  chat,
}: {
  message: Message;
  chat: string;
}) => (
  <p
    className={`${paper} m-0! w-full! max-w-none! ${message.is_mine ? "surface-paper-blush" : "surface-paper"}`}
  >
    <Content message={message} chat={chat} plain />
  </p>
);

function Bubble({
  message,
  partner,
  chat,
  held,
  onHold,
  onPick,
}: {
  message: Message;
  partner: string;
  /** The ID of the chat, to come back to it. */
  chat: string;
  /** It is above the chat for now. */
  held: boolean;
  onHold?: (held: Held) => void;
  /** Set while the partner's messages can be picked. */
  onPick?: () => void;
}) {
  const { sent_at, is_mine, status } = message;
  const hold = useHold(message, onHold);
  const content = (
    <Content
      message={message}
      chat={chat}
      plain={Boolean(onPick) && !is_mine}
    />
  );
  const hidden = held ? "invisible" : "";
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
        <p
          {...hold}
          className={`${paper} ${holdable} ${hidden} surface-paper-blush`}
        >
          <span className="sr-only">คุณ: </span>
          {content}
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
          aria-label={`รายงานข้อความ ${wordsOf(message)}`}
          className={`${paper} cursor-pointer outline-2 outline-navy outline-dashed surface-paper focus-visible:outline-solid`}
          onClick={onPick}
        >
          {content}
        </button>
      ) : (
        <p {...hold} className={`${paper} ${holdable} ${hidden} surface-paper`}>
          {content}
        </p>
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
  chat,
  openedWith,
  held,
  onHold,
  onPick,
}: {
  messages: Message[];
  today: string;
  partner: string;
  chat: string;
  /** When the last message was sent that was there at first. Later ones slide in. */
  openedWith: string;
  /** The ID of the message that is held. */
  held?: string;
  onHold?: (held: Held) => void;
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
        <li
          // The visitor's own message already did, as an UnsentBubble.
          className={`flex flex-col ${!message.is_mine && message.sent_at > openedWith ? "origin-bottom-left motion-safe:animate-message-in" : ""}`}
        >
          <Bubble
            message={message}
            partner={partner}
            chat={chat}
            held={message.id === held}
            onHold={onPick ? undefined : onHold}
            onPick={onPick && (() => onPick(message))}
          />
        </li>
      </Fragment>
    );
  });
}

/** Three dots in crayon that go up and down one after another. */
export function TypingBubble({ partner }: { partner: string }) {
  return (
    <li className="flex origin-bottom-left flex-col items-start motion-safe:animate-message-in">
      <p className={`${paper} surface-paper`}>
        <span className="sr-only">{partner} กำลังพิมพ์</span>
        <span aria-hidden className="flex h-7 items-center gap-1.5">
          {["-rotate-12", "rotate-45", "rotate-[100deg]"].map((turn, index) => (
            <span
              key={turn}
              className="motion-safe:animate-typing"
              style={{ animationDelay: `${index * 0.16}s` }}
            >
              <Image
                src="/textures/crayon-dot.png"
                alt=""
                width={12}
                height={12}
                loading="eager"
                className={turn}
              />
            </span>
          ))}
        </span>
      </p>
      <p aria-hidden className={meta}>
        {partner} กำลังพิมพ์
      </p>
    </li>
  );
}

const slideIn = "origin-bottom-right motion-safe:animate-message-in";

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
        className={`flex flex-col items-end ${slideIn} ${item.state === "sending" ? "opacity-60" : ""}`}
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
    <li className={`flex flex-col items-end ${slideIn}`}>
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
