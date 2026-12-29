"use client";

import { useEffect, useState } from "react";
import { DeskClock } from "./clock";

const SECONDS = 30;
const NOTICE_SECONDS = 4;

/**
 * Counts down next to the question number, then asks people to hurry for a few
 * seconds. They can still answer after that. Give it a new key to start again.
 */
export function QuestionTimer({ children }: { children: React.ReactNode }) {
  // Below zero once the time is up.
  const [left, setLeft] = useState(SECONDS);
  const seconds = Math.max(0, left);

  useEffect(() => {
    // Measured from the clock, because browsers slow timers down in the background.
    const end = Date.now() + SECONDS * 1000;
    const timer = setInterval(() => {
      const now = Math.ceil((end - Date.now()) / 1000);
      setLeft(now);
      if (now <= -NOTICE_SECONDS) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative mb-1 flex items-end justify-between gap-4 text-sm leading-[22px]">
      <p className="text-ink-muted">{children}</p>
      <div role="timer" className="shrink-0">
        <span className="sr-only">{seconds} วินาที</span>
        <DeskClock seconds={seconds} />
      </div>
      {/* Over the question number, so nothing moves under someone's finger. Always
          here, so screen readers notice when the text appears. */}
      <div role="status" className="absolute inset-y-0 right-[134px] left-0">
        {left <= 0 && left > -NOTICE_SECONDS && (
          <p className="absolute right-0 bottom-0 flex min-h-full items-center rounded-control bg-danger-soft px-3 py-1 leading-5 font-bold text-danger">
            เกิน 30 วินาทีแล้ว ควรรีบตอบ เพื่อความแม่นยำของ Mood&nbsp;Check
          </p>
        )}
      </div>
    </div>
  );
}
