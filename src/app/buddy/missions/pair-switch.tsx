"use client";

import Image from "next/image";
import { useLayoutEffect, useState } from "react";
import { type Chat, partnerName } from "@/lib/messages/schema";
import { ChatPicker } from "../chat-picker";

/** Says whose missions these are, and leads to those of the other pair. */
export function PairSwitch({ chat, chats }: { chat: Chat; chats: Chat[] }) {
  const [open, setOpen] = useState(false);
  // Next.js keeps a page that someone left, and this would still be open.
  useLayoutEffect(() => () => setOpen(false), []);
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="flex min-h-11 max-w-[60%] items-center gap-1.5 rounded-control px-2 font-bold"
        onClick={() => setOpen(true)}
      >
        <span className="sr-only">เลือกคู่ ตอนนี้ดูกับ </span>
        <span className="truncate">{partnerName(chat)}</span>
        <Image
          src="/icons/caret-right.svg"
          alt=""
          width={18}
          height={18}
          className="shrink-0 rotate-90"
        />
      </button>
      {open && (
        <ChatPicker
          title="ดูภารกิจกับใคร"
          page="/buddy/missions"
          chats={chats}
          current={chat.id}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
