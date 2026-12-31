"use client";

import { useEffect, useRef, useState } from "react";

/** The digits that one place goes through, from the old one up to the new one. */
function passes(from: number, value: number, place: number) {
  const unit = 10 ** place;
  const before = Math.floor(from / unit);
  const after = Math.floor(value / unit);
  // At most once around, or it is too fast to see.
  const steps =
    after - before < 10 ? after - before : 10 + ((after - before) % 10);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const digit = after - steps + step;
    // No zeros in front of a number.
    return digit <= 0 && place > 0 ? " " : String(((digit % 10) + 10) % 10);
  });
}

/** A number whose digits run up from another one. Without `from` it stands still. */
export function Rolling({
  value,
  from = value,
}: {
  value: number;
  from?: number;
}) {
  if (from >= value) return value;
  const digits = [...String(value)];
  return (
    <span className="tabular-nums">
      {digits.map((digit, index) => {
        const place = digits.length - 1 - index;
        const strip = passes(from, value, place);
        if (strip.length === 1) return digit;
        return (
          <span
            key={place}
            className="rolling-digit"
            data-passes={strip.join("\n")}
            style={
              {
                "--steps": strip.length - 1,
                // The largest place stops last.
                "--wait": `${0.25 + place * 0.12}s`,
              } as React.CSSProperties
            }
          >
            {digit}
          </span>
        );
      })}
    </span>
  );
}

const KEY = "vlvu27-points";

function readSeen(name: string) {
  try {
    return Number(localStorage.getItem(`${KEY} ${name}`)) || 0;
  } catch {
    // A browser that does not allow it. Then it runs up from zero again.
    return 0;
  }
}

function keepSeen(name: string, value: number) {
  try {
    localStorage.setItem(`${KEY} ${name}`, String(value));
  } catch {
    // As above.
  }
}

/** For when someone signs out. */
export function forgetPoints() {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(`${KEY} `)) localStorage.removeItem(name);
    }
  } catch {
    // Then nothing was kept there either.
  }
}

/**
 * Points that run up once from what this browser showed last, when they come
 * into view. They stand still when nothing was added.
 */
export function RollingPoints({
  value,
  name,
}: {
  value: number;
  /** Which points these are, such as those of one pair. */
  name: string;
}) {
  const place = useRef<HTMLSpanElement>(null);
  const [from, setFrom] = useState<number>();

  useEffect(() => {
    const seen = readSeen(name);
    if (seen >= value) {
      keepSeen(name, value);
      return;
    }
    if (!place.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      keepSeen(name, value);
      setFrom(seen);
    });
    observer.observe(place.current);
    return () => observer.disconnect();
  }, [name, value]);

  return (
    <span ref={place}>
      <Rolling value={value} from={from} />
    </span>
  );
}
