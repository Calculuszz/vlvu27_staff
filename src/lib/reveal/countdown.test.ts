import { expect, test } from "vitest";
import { timeLeft } from "./countdown";

const until = "2027-02-14T18:00:00+07:00";
const before = (seconds: number) =>
  timeLeft(until, new Date(until).getTime() / 1000 - seconds);

test("counts in the largest unit, with the rest next to it", () => {
  expect(before(12 * 86400 + 7 * 3600 + 24 * 60 + 36)).toEqual({
    count: 12,
    unit: "วัน",
    due: false,
    hours: 7,
    minutes: 24,
    seconds: 36,
  });
  expect(before(86399)).toMatchObject({ count: 23, unit: "ชั่วโมง" });
  expect(before(60)).toMatchObject({ count: 1, unit: "นาที", seconds: 0 });
  expect(before(1)).toMatchObject({ count: 1, unit: "วินาที", due: false });
});

test("stops at zero", () => {
  expect(before(0)).toMatchObject({ count: 0, unit: "วินาที", due: true });
  expect(before(-5000)).toMatchObject({ count: 0, minutes: 0, due: true });
});
