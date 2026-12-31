"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { type Message, wordsOf } from "@/lib/messages/schema";

/** A message that is held, and where it was on the screen. */
export type Held = {
  message: Message;
  at: { top: number; left: number; width: number; height: number };
};

const HOLD_MS = 420;
/** A finger that moves more than this scrolls. */
const SLIP = 10;

/** There is nothing to do with a clip of one's own. */
const canHold = ({ body, is_mine, status }: Message) =>
  status === "shown" && Boolean(body || !is_mine);

/** For the paper of a message: holding it, or a right click, picks it up. */
export function useHold(message: Message, onHold?: (held: Held) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  /** The click that ends the hold must not open the clip. */
  const taken = useRef(false);
  /** Some browsers mark the word under a right click, so this asks before. */
  const marked = useRef(false);
  const [holding, setHolding] = useState(false);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useLayoutEffect(() => () => clearTimeout(timer.current), []);
  if (!onHold || !canHold(message)) return {};

  const take = (paper: HTMLElement) => {
    stop();
    taken.current = true;
    getSelection()?.removeAllRanges();
    // It is a little smaller under the finger, around the same middle. One more
    // pixel, because these are rounded and a word must not go to the next line.
    const now = paper.getBoundingClientRect();
    const width = paper.offsetWidth + 1;
    const height = paper.offsetHeight;
    onHold({
      message,
      at: {
        width,
        height,
        left: now.left + (now.width - width) / 2,
        top: now.top + (now.height - height) / 2,
      },
    });
  };
  return {
    "data-holding": holding || undefined,
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      taken.current = false;
      marked.current = getSelection()?.isCollapsed === false;
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      const paper = event.currentTarget;
      start.current = { x: event.clientX, y: event.clientY };
      setHolding(true);
      timer.current = setTimeout(() => {
        // Only some phones have this, and only after a first tap.
        navigator.vibrate?.(12);
        take(paper);
      }, HOLD_MS);
    },
    onPointerMove: ({ clientX, clientY }: React.PointerEvent) => {
      const { x, y } = start.current;
      if (holding && Math.hypot(clientX - x, clientY - y) > SLIP) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (event: React.MouseEvent<HTMLElement>) => {
      // Someone who marked a part of the text wants the menu of the browser.
      if (marked.current) return;
      event.preventDefault();
      if (!taken.current) take(event.currentTarget);
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (!taken.current) return;
      taken.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}

const ROW = 52;
const GAP = 10;
const EDGE = 12;

/** The message above a blurred chat, with what can be done with it. */
export function HeldMessage({
  held: { message, at },
  children,
  onReport,
  onClose,
}: {
  held: Held;
  /** The message as it looks in the chat. */
  children: React.ReactNode;
  onReport: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** Lifting the finger that held the message is not a tap next to it. */
  const pressed = useRef(false);
  const [copied, setCopied] = useState<"done" | "failed">();
  const { body, is_mine } = message;
  const outcome = copied && { done: "คัดลอกแล้ว", failed: "คัดลอกไม่ได้" }[copied];
  const rows = Number(Boolean(body)) + Number(!is_mine);
  // Room for the menu under it, also when it was at the bottom of the chat.
  const top = Math.min(
    Math.max(at.top, EDGE),
    innerHeight - at.height - GAP - rows * ROW - 16 - EDGE,
  );

  useLayoutEffect(() => {
    const menu = dialog.current;
    if (menu && !menu.open) menu.showModal();
  }, []);

  async function leave(then = onClose) {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const fade = [{}, { opacity: 0 }];
      const how = { duration: 150, fill: "forwards" } as const;
      dialog.current?.animate(fade, { ...how, pseudoElement: "::backdrop" });
      // Rejected when the page is left in the meantime.
      await dialog.current?.animate(fade, how).finished?.catch(() => {});
    }
    then();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(body ?? "");
      setCopied("done");
    } catch {
      setCopied("failed");
    }
    setTimeout(() => void leave(), 800);
  }

  const row =
    "flex w-full items-center justify-between gap-4 px-2 text-left font-bold not-first:border-t-2 not-first:border-dashed not-first:border-[#d9c6be]";
  return (
    <dialog
      ref={dialog}
      aria-label={`ข้อความ ${wordsOf(message)}`}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent text-ink backdrop:bg-[#3a223066] backdrop:backdrop-blur-md motion-safe:backdrop:animate-fade-in"
      onCancel={(event) => {
        event.preventDefault();
        void leave();
      }}
      onClose={onClose}
      onPointerDown={() => {
        pressed.current = true;
      }}
      onClick={({ target, currentTarget }) => {
        if (pressed.current && target === currentTarget) void leave();
      }}
    >
      <div
        className={`pointer-events-none absolute motion-safe:animate-lift ${is_mine ? "origin-right" : "origin-left"}`}
        style={
          {
            top,
            left: at.left,
            width: at.width,
            "--from": `${at.top - top}px`,
          } as React.CSSProperties
        }
      >
        {children}
      </div>
      <div
        className={`absolute w-[230px] px-4 py-2 surface-paper motion-safe:animate-menu-in ${is_mine ? "origin-top-right" : "origin-top-left"}`}
        style={{
          top: top + at.height + GAP,
          ...(is_mine
            ? { right: innerWidth - at.left - at.width }
            : { left: at.left }),
        }}
      >
        {/* Not in the button, or that has no name. */}
        <p role="status" className="sr-only">
          {outcome}
        </p>
        {body && (
          <button
            type="button"
            className={row}
            style={{ height: ROW }}
            onClick={() => void copy()}
          >
            {outcome ?? "คัดลอก"}
            <Image
              src={copied === "done" ? "/icons/check.svg" : "/icons/copy.svg"}
              alt=""
              width={22}
              height={22}
            />
          </button>
        )}
        {!is_mine && (
          <button
            type="button"
            className={row}
            style={{ height: ROW }}
            onClick={() => void leave(onReport)}
          >
            รายงานข้อความ
            <Image src="/icons/flag.svg" alt="" width={20} height={20} />
          </button>
        )}
      </div>
    </dialog>
  );
}
