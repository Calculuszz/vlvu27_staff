import { useSyncExternalStore } from "react";

function everySecond(listener: () => void) {
  const timer = setInterval(listener, 1000);
  return () => clearInterval(timer);
}

/** The clock of this device in whole seconds, or null until the browser runs. */
export const useNow = () =>
  useSyncExternalStore(
    everySecond,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );

const DAY = 24 * 60 * 60;

/** What is left until a moment, in the largest unit that is not zero. */
export function timeLeft(until: string, now: number) {
  const left = Math.max(0, Math.ceil(new Date(until).getTime() / 1000) - now);
  const units = [
    { count: Math.floor(left / DAY), unit: "วัน" },
    { count: Math.floor(left / 3600), unit: "ชั่วโมง" },
    { count: Math.floor(left / 60), unit: "นาที" },
    { count: left, unit: "วินาที" },
  ];
  return {
    ...(units.find(({ count }) => count > 0) ?? units[3]!),
    due: left === 0,
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  };
}
