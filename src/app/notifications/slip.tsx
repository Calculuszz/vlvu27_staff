"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type Notification, wordsOf } from "@/lib/notifications/schema";
import { Picture } from "./pictures";

/** The list still has it after that. */
const SHOW_MS = 10_000;
/** Further than this, or faster, and it is thrown away. */
const FAR = { side: 90, up: 30 };
const FAST = 0.5;

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const whole = { clipPath: "inset(0 0 0 0 round 32px)" };
/** The pill that it came from. */
const pill = {
  clipPath:
    "inset(0 calc(50% - 56px) calc(100% - 34px) calc(50% - 56px) round 17px)",
  translate: "0 -58px",
};

type Hold = {
  id: number;
  x: number;
  y: number;
  /** The last places of the finger, for its speed. */
  trail: { x: number; y: number; at: number }[];
  moved: boolean;
};

/**
 * What is new, in a dark pill at the top that stretches into a message. It
 * follows the finger, and goes away when it is thrown up or to a side.
 */
export function Slip({
  item,
  onClose,
}: {
  item: Notification;
  onClose: () => void;
}) {
  const words = wordsOf(item);
  const paper = useRef<HTMLDivElement>(null);
  const hold = useRef<Hold>(undefined);
  /** The click that ends a pull must not open the link. */
  const pulled = useRef(false);
  const leaving = useRef(false);
  const [held, setHeld] = useState(false);

  async function leave(to: Keyframe, duration: number, from: Keyframe = {}) {
    if (leaving.current) return;
    leaving.current = true;
    if (!still()) {
      const going = paper.current?.animate([from, to], {
        duration,
        easing: "cubic-bezier(0.4, 0, 0.7, 1)",
        fill: "forwards",
      });
      // Rejected when it is taken away in the meantime.
      await going?.finished?.catch(() => {});
    }
    onClose();
  }
  const shrink = () => leave({ ...pill, opacity: 0 }, 260, whole);

  const shrinkLater = useRef(shrink);
  useEffect(() => {
    shrinkLater.current = shrink;
  });
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => void shrinkLater.current(), SHOW_MS);
    return () => clearTimeout(timer);
  }, [held]);

  function place(x: number, y: number) {
    if (paper.current)
      paper.current.style.transform = `translate(${x}px,${y}px)`;
  }

  function letGo(event: React.PointerEvent, thrown: boolean) {
    const from = hold.current;
    if (!from || from.id !== event.pointerId) return;
    hold.current = undefined;
    setHeld(false);
    if (!from.moved) return;
    const x = event.clientX - from.x;
    const y = event.clientY - from.y;
    const first = from.trail[0]!;
    const time = Math.max(event.timeStamp - first.at, 8);
    const speed = {
      x: (event.clientX - first.x) / time,
      y: (event.clientY - first.y) / time,
    };
    const aside =
      Math.abs(x) > FAR.side ||
      (Math.abs(speed.x) > FAST && speed.x * x > 0 && Math.abs(x) > 20);
    const up = y < -FAR.up || (speed.y < -FAST && y < 0);
    if (thrown && (aside || up)) {
      void leave(
        {
          transform:
            aside && Math.abs(x) > Math.abs(y)
              ? `translate(${Math.sign(x) * innerWidth}px,${y}px)`
              : `translate(${x}px,-190px)`,
        },
        200,
      );
      return;
    }
    const before = paper.current?.style.transform;
    place(0, 0);
    if (!still())
      paper.current?.animate([{ transform: before }, {}], {
        duration: 450,
        easing: "cubic-bezier(0.3, 1.5, 0.5, 1)",
      });
  }

  return (
    <div
      ref={paper}
      className="pointer-events-auto touch-none drop-shadow-[0_6px_8px_#3a22304d]"
      onPointerDown={(event) => {
        pulled.current = false;
        if (event.button !== 0 || leaving.current) return;
        const { pointerId: id, clientX: x, clientY: y, timeStamp: at } = event;
        hold.current = { id, x, y, trail: [{ x, y, at }], moved: false };
        setHeld(true);
      }}
      onPointerMove={(event) => {
        const from = hold.current;
        if (!from || from.id !== event.pointerId) return;
        const x = event.clientX - from.x;
        const y = event.clientY - from.y;
        if (!from.moved) {
          if (Math.hypot(x, y) < 6) return;
          from.moved = pulled.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        const at = event.timeStamp;
        from.trail = [
          ...from.trail.filter((spot) => at - spot.at < 100),
          { x: event.clientX, y: event.clientY, at },
        ];
        // Down is not a way out, so it holds back.
        place(x, y > 0 ? 40 * (1 - 1 / (y / 70 + 1)) : y);
      }}
      onPointerUp={(event) => letGo(event, true)}
      onPointerCancel={(event) => letGo(event, false)}
      onClickCapture={(event) => {
        if (!pulled.current) return;
        pulled.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <div className="rounded-[32px] bg-ink text-[#fff9ea] motion-safe:animate-island-in">
        <div className="grid grid-cols-[minmax(0,1fr)_48px] items-center pr-2 motion-safe:animate-island-words">
          <Link
            href={words.href}
            draggable={false}
            onClick={onClose}
            className="grid min-h-[84px] grid-cols-[76px_minmax(0,1fr)] items-center gap-3 rounded-[32px] py-2.5 pl-4 -outline-offset-4 outline-[#fff9ea]"
          >
            <Picture kind={item.kind} className="justify-self-center" />
            <span className="min-w-0">
              <b className="line-clamp-2 text-lg leading-[27px] wrap-anywhere">
                {words.title}
              </b>
              <span className="block text-[15px] leading-[23px]">
                {words.invitation}
              </span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="ปิดแจ้งเตือนนี้"
            className="grid size-12 place-items-center rounded-full -outline-offset-4 outline-[#fff9ea]"
            onClick={() => void shrink()}
          >
            <Image
              src="/icons/x.svg"
              alt=""
              width={22}
              height={22}
              className="brightness-0 invert"
            />
          </button>
        </div>
      </div>
    </div>
  );
}
