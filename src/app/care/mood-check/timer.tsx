"use client";

import { useEffect, useState } from "react";

const SECONDS = 30;

/**
 * Counts down next to the question number, then says that time is up. People can
 * still answer after that. Give it a new key to start again.
 */
export function QuestionTimer({ children }: { children: React.ReactNode }) {
  const [left, setLeft] = useState(SECONDS);

  useEffect(() => {
    // Measured from the clock, because browsers slow timers down in the background.
    const end = Date.now() + SECONDS * 1000;
    const timer = setInterval(() => {
      const now = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(now);
      if (now === 0) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mb-1 text-sm leading-[22px]">
      <div className="flex justify-between gap-4">
        <p className="text-ink-muted">{children}</p>
        <p
          role="timer"
          className={`shrink-0 font-bold tabular-nums ${left <= 10 ? "text-danger" : ""}`}
        >
          {left} วินาที
        </p>
      </div>
      {/* Always here, so screen readers notice when the text appears. */}
      <div role="status">
        {left === 0 && (
          <p className="my-2 rounded-control bg-danger-soft px-3 py-2 font-bold text-danger">
            หมดเวลาแล้ว แต่ยังตอบต่อได้
          </p>
        )}
      </div>
    </div>
  );
}
