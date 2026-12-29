"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DeskClock } from "./clock";

/** For all questions together. */
const SECONDS = 30;
const CENTERED_SECONDS = 4;

/**
 * Counts down next to the question number. When the time is up, a message shows
 * in the middle of the form, then moves next to the clock and stays. It never
 * stops anyone from answering. The form around it must be `relative`.
 */
export function MoodCheckTimer({ children }: { children: React.ReactNode }) {
  // Below zero once the time is up.
  const [left, setLeft] = useState(SECONDS);
  const message = useRef<HTMLParagraphElement>(null);
  const center = useRef<DOMRect>(undefined);
  const seconds = Math.max(0, left);
  const docked = left <= -CENTERED_SECONDS;

  useEffect(() => {
    // Measured from the clock, because browsers slow timers down in the background.
    const end = Date.now() + SECONDS * 1000;
    const timer = setInterval(() => {
      const now = Math.ceil((end - Date.now()) / 1000);
      if (now <= -CENTERED_SECONDS) {
        clearInterval(timer);
        center.current = message.current?.getBoundingClientRect();
      }
      setLeft(now);
    }, 250);
    return () => clearInterval(timer);
  }, []);

  // Slides the message from the middle to its place next to the clock.
  useLayoutEffect(() => {
    const from = center.current;
    const to = message.current?.getBoundingClientRect();
    if (!docked || !from || !to) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const x = from.x + from.width / 2 - to.x - to.width / 2;
    const y = from.y + from.height / 2 - to.y - to.height / 2;
    message.current?.animate(
      [{ transform: `translate(${x}px, ${y}px) scale(1.3)` }, {}],
      { duration: 500, easing: "ease-in-out" },
    );
  }, [docked]);

  return (
    <div className="mb-1 flex items-end justify-between gap-2 text-sm leading-[22px] max-[460px]:min-h-[86px]">
      <div className="min-w-0">
        {/* Always here, so screen readers notice when the text appears. Taps go
            through it to the answers. */}
        <div
          role="status"
          className={
            docked
              ? ""
              : "pointer-events-none absolute inset-0 z-10 text-center"
          }
        >
          {left <= 0 && (
            <p
              ref={message}
              className={`bg-danger-soft font-bold text-danger ${
                docked
                  ? "relative z-10 mb-1 rounded-control px-2 py-0.5 leading-[19px]"
                  : "sticky top-[38%] mx-auto w-fit max-w-[300px] rounded-control px-6 py-5 text-xl leading-8 shadow-[0_6px_18px_#3a223059]"
              }`}
            >
              เกิน 30 วินาทีแล้ว ควรรีบตอบ เพื่อความแม่นยำของ Mood&nbsp;Check
            </p>
          )}
        </div>
        <p className="text-ink-muted">{children}</p>
      </div>
      <div role="timer" className="shrink-0">
        <span className="sr-only">{seconds} วินาที</span>
        <DeskClock seconds={seconds} />
      </div>
    </div>
  );
}
