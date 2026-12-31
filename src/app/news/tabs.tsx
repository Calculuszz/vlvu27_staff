"use client";

import { useState } from "react";

const names = ["ทั้งหมด", "กิจกรรม onsite"];

/** Shows everything, or only the events. Both are already on the page. */
export function NewsTabs({
  all,
  events,
}: {
  all: React.ReactNode;
  events: React.ReactNode;
}) {
  const [shown, setShown] = useState(0);
  return (
    <>
      <div
        role="group"
        aria-label="เลือกประกาศ"
        className="relative -mx-1.5 -mt-3.5 flex gap-1"
      >
        {names.map((name, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={shown === index}
            className={`relative min-h-[52px] flex-1 px-2 leading-6 surface-label-plain before:filter-none! ${shown === index ? "font-bold" : "font-semibold"}`}
            onClick={() => setShown(index)}
          >
            {index === 0 && (
              // One paper that slides to the button that is chosen.
              <span
                className={`absolute! -inset-px drop-shadow-[0_3px_2px_#3a223052] surface-label-sun motion-safe:transition-[translate] motion-safe:duration-450 motion-safe:ease-spring ${shown === 1 ? "translate-x-[calc(100%+4px)]" : ""}`}
              />
            )}
            <span className="relative">{name}</span>
          </button>
        ))}
      </div>
      {shown === 0 ? all : events}
    </>
  );
}
