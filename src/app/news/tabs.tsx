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
        className="-mx-1.5 -mt-3.5 flex gap-1"
      >
        {names.map((name, index) => (
          <button
            key={name}
            type="button"
            aria-pressed={shown === index}
            className={`min-h-[52px] flex-1 px-2 leading-6 ${
              shown === index
                ? "font-bold drop-shadow-[0_3px_2px_#3a223052] surface-label-sun"
                : "font-semibold surface-label-plain before:filter-none!"
            }`}
            onClick={() => setShown(index)}
          >
            {name}
          </button>
        ))}
      </div>
      {shown === 0 ? all : events}
    </>
  );
}
