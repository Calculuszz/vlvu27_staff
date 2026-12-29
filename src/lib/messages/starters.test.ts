import { expect, test } from "vitest";
import { MAX_MESSAGE } from "./schema";
import {
  firstStarters,
  otherStarters,
  starterOf,
  starters,
  withStarter,
} from "./starters";

test("there are enough questions, each once and short enough", () => {
  expect(starters.length).toBeGreaterThanOrEqual(20);
  expect(new Set(starters).size).toBe(starters.length);
  expect(starters.every((text) => text.length < MAX_MESSAGE)).toBe(true);
});

test("no question asks who someone is", () => {
  expect(starters.join(" ")).not.toMatch(/ฝ่าย|ชื่อ|IG|ไอจี|คณะ|ภาค|ชั้นปี|รหัส/i);
});

test.each([0, 0.5, 0.999])("the next three are all different (%s)", (n) => {
  const next = otherStarters(firstStarters, () => n);
  expect(new Set([...firstStarters, ...next]).size).toBe(6);
});

test("each day has one question, and the next day another", () => {
  expect(starters).toContain(starterOf("2027-01-11"));
  expect(starterOf("2027-01-12")).not.toBe(starterOf("2027-01-11"));
});

test("a question never replaces what someone wrote", () => {
  const [one, two] = firstStarters as [string, string];
  expect(withStarter("", one)).toBe(one);
  expect(withStarter(one, two)).toBe(two);
  expect(withStarter("สวัสดี ", one)).toBe(`สวัสดี ${one}`);
});
