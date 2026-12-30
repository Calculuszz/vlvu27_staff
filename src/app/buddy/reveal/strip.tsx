"use client";

import Image from "next/image";
import { useRef, useState } from "react";

/** The paper of one part of a torn ticket, with its white inside along the tear. */
export function TornPaper({
  part,
  color,
  torn,
}: {
  part: "strip" | "rest";
  color: string;
  /** Whether the tear can be seen. */
  torn: boolean;
}) {
  const edge = `absolute inset-0 ticket-edge [--hole:-1px] ${
    part === "strip" ? "torn-strip [--end:16px]" : "torn-rest [--top:16px]"
  }`;
  return (
    <span aria-hidden className="absolute inset-0 surface-ticket">
      {torn && <span className={`${edge} bg-[#fff9ee] [--fibre:3px]`} />}
      <span className={`${edge} creased ${color}`} />
    </span>
  );
}

const place = "absolute inset-x-0 top-0 z-3 h-[90px]";
const label =
  "absolute inset-x-6 top-[15px] flex h-[50px] items-center gap-2.5 bg-[#fffbef] px-2 font-bold";
const dots = (
  <span
    aria-hidden
    className="absolute inset-x-11 top-[73px] border-t-4 border-dotted border-[#fffbef]"
  />
);

/** Before the reveal: the strip is there, and nothing can tear it. */
export function LockedStrip({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className={place}>
      <TornPaper part="strip" color={color} torn={false} />
      <p className={`${label} justify-center text-center leading-5`}>
        <Image src="/icons/lock.svg" alt="" width={20} height={20} />
        {children}
      </p>
      {dots}
    </div>
  );
}

/**
 * Tears off when it is pulled to the right, and closes again when it is let go too
 * early. A tap or the Enter key tears it too.
 */
export function TearStrip({
  color,
  off,
  pulled,
  onPull,
  onTear,
}: {
  color: string;
  /** It was just torn off and flies away. */
  off: boolean;
  /** How far, from 0 to 1. */
  pulled: number;
  onPull: (pulled: number) => void;
  onTear: () => void;
}) {
  const from = useRef<number>(null);
  const moved = useRef(false);
  const [held, setHeld] = useState(false);

  const letGo = () => {
    from.current = null;
    setHeld(false);
  };

  return (
    <button
      type="button"
      disabled={off}
      className={`${place} origin-[97%_100%] cursor-grab touch-pan-y [--press:1] active:cursor-grabbing ${
        off
          ? "strip-off"
          : held
            ? "transition-none"
            : "motion-safe:transition-[rotate,translate] motion-safe:duration-300"
      }`}
      style={
        off
          ? undefined
          : {
              rotate: `${pulled * 13}deg`,
              translate: `${pulled * 5}px ${pulled * -5}px`,
            }
      }
      onPointerDown={(event) => {
        from.current = event.clientX;
        moved.current = false;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setHeld(true);
      }}
      onPointerMove={(event) => {
        if (from.current === null) return;
        // Not the box around it, which grows as it turns.
        const wide = event.currentTarget.offsetWidth || 358;
        const by = (event.clientX - from.current) / (wide * 0.62);
        if (Math.abs(by) > 0.02) moved.current = true;
        if (by >= 1) {
          letGo();
          onTear();
        } else onPull(Math.max(0, by));
      }}
      onPointerUp={() => {
        if (from.current === null) return;
        letGo();
        if (pulled > 0.55) onTear();
        else onPull(0);
      }}
      onPointerCancel={() => {
        letGo();
        onPull(0);
      }}
      onClick={() => {
        if (!moved.current) onTear();
        moved.current = false;
      }}
    >
      <TornPaper part="strip" color={color} torn={off || pulled > 0} />
      <span className={`${label} justify-end pr-4`}>
        ลากเพื่อฉีก
        <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
      </span>
      {dots}
    </button>
  );
}
