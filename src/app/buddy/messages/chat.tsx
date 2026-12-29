"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ReportSheet } from "@/components/report-sheet";
import { SessionExpired } from "@/components/session-expired";
import { Sheet } from "@/components/sheet";
import { arrow, quietButton, sticker } from "@/components/ui";
import { outboxOf, setDraft, useOutbox } from "@/lib/messages/outbox";
import {
  type Chat as ChatInfo,
  MAX_DETAILS,
  type Message,
  partnerName,
  partnerRole,
} from "@/lib/messages/schema";
import { reportMessage } from "./actions";
import { Bubbles, UnsentBubble } from "./bubbles";
import { Composer } from "./composer";
import { MessagesFrame } from "./frame";
import { useMessages } from "./use-messages";
import { useScreen } from "./use-screen";

/** The HR card stays while a hidden message is among the last ones. */
const RECENT = 10;

/**
 * What a message that was not sent looks like, unseen. Without a connection it is
 * too late to fetch these pictures.
 */
const neededOffline = (
  <div
    aria-hidden
    className="pointer-events-none absolute size-px overflow-hidden opacity-0"
  >
    <div className="surface-paper-cream" />
    <div className="surface-paper-blush" />
    <Image
      src="/icons/warning-circle.svg"
      alt=""
      width={20}
      height={20}
      loading="eager"
    />
  </div>
);

const about = {
  open: "",
  ended: "แชทเก่า",
  left: "ปิดอยู่",
};

const closed = {
  ended: "คู่นี้จบแล้ว อ่านแชทเก่าได้ แต่ส่งเพิ่มไม่ได้",
  left: "คู่ของคุณออกจากโครงการแล้ว อ่านแชทเก่าได้ แต่ส่งเพิ่มไม่ได้",
};

const hrCard = (
  <Link
    href="/care/support"
    className="-mx-1 flex min-h-[105px] items-center gap-3 px-6 py-5 surface-paper-mist"
  >
    <span className="flex-1 leading-[25px]">
      <b className="block">ไม่สบายใจกับเรื่องนี้ไหม</b>
      ขอคุยกับ HR ได้เสมอ
    </span>
    {arrow}
  </Link>
);

const nothingYet = (
  <div className="flex flex-col items-center pb-[27px] text-center">
    <Image
      src="/paper-plane.png"
      alt=""
      width={150}
      height={121}
      loading="eager"
      className={`${sticker} w-[150px] -rotate-8`}
    />
    <h2 className="mt-2 text-[25px] leading-[38px] font-bold">ทักคนแรกเลยไหม</h2>
    <p className="mt-1">
      ยังไม่มีใครพิมพ์อะไร
      <br />
      เลือกคำถามด้านล่างได้
    </p>
  </div>
);

/** The other chats of the visitor. Everyone has a buddy and a budder. */
function ChatPicker({
  chats,
  current,
  onClose,
}: {
  chats: ChatInfo[];
  current: string;
  onClose: () => void;
}) {
  return (
    <Sheet title="เลือกแชท" onClose={onClose}>
      <ul className="mt-3 flex flex-col gap-1">
        {chats.map((chat) => (
          <li key={chat.id}>
            <Link
              href={`/buddy/messages?chat=${chat.id}`}
              aria-current={chat.id === current ? "page" : undefined}
              className={`-mx-1.5 flex min-h-[67px] items-center gap-3 px-[22px] py-3.5 ${chat.id === current ? "surface-paper-mist" : "surface-paper"}`}
              onClick={onClose}
            >
              <span className="min-w-0 flex-1">
                <b className="block wrap-anywhere">{partnerName(chat)}</b>
                <span className="block text-sm leading-[22px] text-ink-muted">
                  {[partnerRole(chat.my_role), about[chat.state]]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {arrow}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-center">
        <button type="button" className={quietButton} onClick={onClose}>
          ปิด
        </button>
      </div>
    </Sheet>
  );
}

export function Chat({
  chat,
  chats,
  initial,
  today,
}: {
  chat: ChatInfo;
  chats: ChatInfo[];
  /** The latest messages, oldest first. */
  initial: Message[];
  /** As dayOf() writes it. */
  today: string;
}) {
  const router = useRouter();
  const {
    messages,
    unsent,
    arrived,
    hasOlder,
    older,
    loadOlder,
    refresh,
    send,
    expired,
    closeExpired,
  } = useMessages(chat, initial, () => router.refresh());
  const slot = outboxOf(chat);
  const { draft } = useOutbox(slot);
  const [open, setOpen] = useState<"picker" | "choosing">();
  const [reporting, setReporting] = useState<Message>();
  /** The last message that was on the screen, once someone scrolls up. */
  const [seenUntil, setSeenUntil] = useState<string>();
  const list = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLButtonElement>(null);
  useScreen();

  // Next.js keeps a page that someone left, and these would still be open.
  useLayoutEffect(
    () => () => {
      setOpen(undefined);
      setReporting(undefined);
    },
    [],
  );

  // The button for older messages presses itself when it comes into view.
  const first = messages[0]?.id;
  const mayLoad = hasOlder && !older;
  useEffect(() => {
    if (!mayLoad || !top.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void loadOlder();
      },
      { root: list.current, rootMargin: "200px 0px 0px" },
    );
    observer.observe(top.current);
    return () => observer.disconnect();
  }, [mayLoad, first, loadOlder]);

  const name = partnerName(chat);
  const isOpen = chat.state === "open";
  const canReport = messages.some(
    ({ is_mine, status }) => !is_mine && status === "shown",
  );
  const choosing = open === "choosing";
  const hasNew =
    seenUntil !== undefined &&
    arrived !== undefined &&
    arrived.sent_at > seenUntil;
  // The list is laid out from the bottom, so this is where it starts.
  const toBottom = () => list.current?.scrollTo({ top: 0 });

  return (
    <MessagesFrame
      current="chat"
      title={
        chats.length > 1 ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={`${name} เลือกแชทอื่น`}
            className="flex min-h-11 max-w-full items-center gap-1.5 text-left"
            onClick={() => setOpen("picker")}
          >
            <span className="truncate">{name}</span>
            <Image
              src="/icons/caret-right.svg"
              alt=""
              width={18}
              height={18}
              className="shrink-0 rotate-90"
            />
          </button>
        ) : (
          name
        )
      }
      action={
        <button
          type="button"
          aria-label="รายงานข้อความ"
          aria-pressed={choosing}
          className="grid size-11 shrink-0 place-items-center rounded-control"
          onClick={() => setOpen(choosing ? undefined : "choosing")}
        >
          <Image src="/icons/flag-large.svg" alt="" width={24} height={24} />
        </button>
      }
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <h1 className="sr-only">แชทกับ {name}</h1>
        {neededOffline}
        <div
          ref={list}
          role="region"
          aria-label={`แชทกับ ${name}`}
          tabIndex={0}
          className="flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto overscroll-contain px-3.5 pt-4 pb-[18px] -outline-offset-2 outline-navy focus-visible:outline-2"
          onScroll={({ currentTarget }) => {
            const atBottom = Math.abs(currentTarget.scrollTop) < 40;
            setSeenUntil((until) =>
              atBottom ? undefined : (until ?? messages.at(-1)?.sent_at ?? ""),
            );
          }}
        >
          <div>
            {hasOlder && (
              <div className="flex justify-center pb-2">
                <button
                  ref={top}
                  type="button"
                  disabled={older === "loading"}
                  className={quietButton}
                  onClick={() => void loadOlder()}
                >
                  {older === "loading"
                    ? "กำลังโหลด…"
                    : older === "failed"
                      ? "โหลดไม่สำเร็จ ลองอีกครั้ง"
                      : "ดูข้อความก่อนหน้า"}
                </button>
              </div>
            )}
            {messages.length + unsent.length === 0 && nothingYet}
            <ul className="flex flex-col gap-1.5">
              <Bubbles
                messages={messages}
                today={today}
                partner={name}
                onPick={choosing ? setReporting : undefined}
              />
              {unsent.map((item) => (
                <UnsentBubble
                  key={item.id}
                  item={item}
                  onAgain={isOpen ? () => void send(item) : undefined}
                />
              ))}
            </ul>
            {messages
              .slice(-RECENT)
              .some(({ status }) => status !== "shown") && (
              <div className="-mb-2.5">{hrCard}</div>
            )}
          </div>
        </div>
        {hasNew && (
          <button
            type="button"
            className="absolute bottom-2 left-1/2 min-h-11 -translate-x-1/2 px-5 text-sm font-bold surface-label-sun"
            onClick={toBottom}
          >
            มีข้อความใหม่
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {arrived?.body && `${name}: ${arrived.body}`}
      </p>
      {choosing && (
        <div className="mx-3.5 mb-2 flex shrink-0 items-center justify-between gap-2 rounded-control bg-surface pl-3.5">
          <p role="status" className="text-[15px] leading-6">
            {canReport ? "แตะข้อความที่อยากรายงาน" : "ยังไม่มีข้อความจากคู่ให้รายงาน"}
          </p>
          <button
            type="button"
            className={quietButton}
            onClick={() => setOpen(undefined)}
          >
            ยกเลิก
          </button>
        </div>
      )}
      {chat.state === "open" ? (
        <Composer
          draft={draft}
          onDraft={(text) => setDraft(slot, text)}
          onSend={(body) => {
            void send({ id: crypto.randomUUID(), body });
            toBottom();
          }}
        />
      ) : (
        <p className="mx-2.5 mb-3 shrink-0 px-6 py-5 text-center surface-paper">
          {closed[chat.state]}
        </p>
      )}
      {open === "picker" && (
        <ChatPicker
          chats={chats}
          current={chat.id}
          onClose={() => setOpen(undefined)}
        />
      )}
      {reporting && (
        <ReportSheet
          text={reporting.body ?? ""}
          note="Admin Buddy–Budder จะเห็นข้อความที่คุณรายงาน คู่ของคุณจะไม่รู้ว่าคุณรายงาน"
          maxDetails={MAX_DETAILS}
          textClassName="-mx-1.5 -mb-2 px-6 py-[18px]"
          choiceClassName="-my-1 min-h-[55px] py-3"
          onReport={async (reason, details) => {
            const problem = await reportMessage({
              id: reporting.id,
              reason,
              details,
            });
            if (!problem) await refresh();
            return problem;
          }}
          onClose={() => {
            setReporting(undefined);
            setOpen(undefined);
            // The button that opened this is gone by now.
            list.current?.focus({ preventScroll: true });
          }}
        />
      )}
      {expired && <SessionExpired onClose={closeExpired} />}
    </MessagesFrame>
  );
}
