"use client";

import Image from "next/image";
import { useLayoutEffect, useState } from "react";
import { type Chat, partnerName } from "@/lib/messages/schema";
import { ChatPicker } from "./chat-picker";

/** Says whose page this is, and leads to the same page for the other pair. */
export function PairSwitch({
  chat,
  chats,
  title,
  page,
}: {
  chat: Chat;
  chats: Chat[];
  /** Above the list of chats. */
  title: string;
  page: React.ComponentProps<typeof ChatPicker>["page"];
}) {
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
        <span className="sr-only">เลือกคู่ ตอนนี้คือ </span>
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
          title={title}
          page={page}
          chats={chats}
          current={chat.id}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
