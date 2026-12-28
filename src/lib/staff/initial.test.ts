import { expect, test } from "vitest";
import { initial } from "./initial";

test.each([
  ["มะปราง", "ม"],
  ["เมย์", "ม"],
  ["ไอซ์", "อ"],
  ["june", "J"],
  ["", ""],
])("%s has the initial %s", (name, letter) => {
  expect(initial(name)).toBe(letter);
});
