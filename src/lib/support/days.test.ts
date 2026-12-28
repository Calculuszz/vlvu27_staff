import { expect, test } from "vitest";
import { weekOf } from "./days";

test.each([
  ["2026-12-27", "21 ธ.ค. – 27 ธ.ค."],
  ["2026-12-28", "28 ธ.ค. – 3 ม.ค."],
  ["2027-01-03", "28 ธ.ค. – 3 ม.ค."],
  ["2027-01-04", "4 ม.ค. – 10 ม.ค."],
])("the week of %s runs from Monday to Sunday", (day, week) => {
  expect(weekOf(day)).toBe(week);
});
