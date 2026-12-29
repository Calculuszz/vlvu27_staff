"use client";

import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { arrow, quietButton } from "@/components/ui";
import { type Chat, partnerName, partnerRole } from "@/lib/messages/schema";

const about = {
  open: "",
  ended: "แชทเก่า",
  left: "ปิดอยู่",
};

/** The other chats of the visitor. Everyone has a buddy and a budder. */
export function ChatPicker({
  title,
  page,
  chats,
  current,
  onClose,
}: {
  title: string;
  /** Where a choice leads, with the chat in the address. */
  page:
    | "/buddy/messages"
    | "/buddy/messages/letters/new"
    | "/buddy/missions"
    | "/buddy/leaderboard";
  chats: Chat[];
  current: string;
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <ul className="mt-3 flex flex-col gap-1">
        {chats.map((chat) => (
          <li key={chat.id}>
            <Link
              href={`${page}?chat=${chat.id}`}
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
