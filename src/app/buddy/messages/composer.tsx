"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { MAX_MESSAGE } from "@/lib/messages/schema";
import {
  firstStarters,
  otherStarters,
  withStarter,
} from "@/lib/messages/starters";

/** Keeps the keyboard open, and the page from moving under the finger. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

const chip =
  "flex min-h-[52px] shrink-0 items-center px-[18px] leading-6 font-semibold whitespace-nowrap surface-label-plain before:filter-none!";

/** Questions to start with, and the box to write in. */
export function Composer({
  draft,
  onDraft,
  onSend,
}: {
  draft: string;
  onDraft: (draft: string) => void;
  onSend: (body: string) => void;
}) {
  const [starters, setStarters] = useState(firstStarters);
  const box = useRef<HTMLTextAreaElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const left = MAX_MESSAGE - draft.length;

  function send() {
    const body = draft.trim();
    if (!body) {
      box.current?.focus();
      return;
    }
    onSend(body);
    onDraft("");
  }

  return (
    <>
      <div
        ref={row}
        role="group"
        aria-label="คำถามชวนคุย"
        className="flex shrink-0 scrollbar-none gap-1 overflow-x-auto px-3.5 short:hidden"
      >
        {starters.map((starter) => (
          <button
            key={starter}
            type="button"
            className={chip}
            onMouseDown={keepFocus}
            onClick={() => {
              onDraft(withStarter(draft, starter).slice(0, MAX_MESSAGE));
              box.current?.focus();
            }}
          >
            {starter}
          </button>
        ))}
        <button
          type="button"
          aria-label="สุ่มคำถามใหม่"
          className={`${chip} min-w-[52px] justify-center px-3!`}
          onMouseDown={keepFocus}
          onClick={() => {
            setStarters(otherStarters(starters));
            row.current?.scrollTo({ left: 0 });
          }}
        >
          <Image src="/icons/retry.svg" alt="" width={24} height={24} />
        </button>
      </div>
      <form
        className="mt-2.5 flex shrink-0 items-end gap-2 px-3.5 pb-3.5"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <div className="relative flex min-w-0 flex-1">
          <textarea
            ref={box}
            rows={1}
            value={draft}
            maxLength={MAX_MESSAGE}
            aria-label="ข้อความถึงคู่ของคุณ"
            placeholder="พิมพ์ถึงคู่ของคุณ"
            className="field-sizing-content max-h-[142px] min-h-[58px] w-full resize-none surface-outline bg-surface px-3.5 py-3 outline-none placeholder:text-ink-muted"
            onChange={(event) => onDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key !== "Enter" ||
                event.shiftKey ||
                // Enter also picks a word in a Japanese or Chinese keyboard.
                event.nativeEvent.isComposing ||
                // On a phone there is no other key for a new line.
                !matchMedia("(hover: hover) and (pointer: fine)").matches
              )
                return;
              event.preventDefault();
              send();
            }}
          />
          {left <= 100 && (
            <p
              role="status"
              className="absolute -top-3 right-2 rounded-control bg-surface px-1.5 text-sm leading-[22px] text-ink-muted"
            >
              เหลืออีก {left} ตัว
            </p>
          )}
        </div>
        <button
          type="submit"
          aria-label="ส่ง"
          className="grid h-[58px] w-[62px] shrink-0 place-items-center surface-label-main"
          onMouseDown={keepFocus}
        >
          <Image src="/icons/plane-tilt.svg" alt="" width={22} height={22} />
        </button>
      </form>
    </>
  );
}
