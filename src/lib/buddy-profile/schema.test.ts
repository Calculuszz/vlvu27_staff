import { expect, test } from "vitest";
import { aliasKey, buddyProfileInput, isOwnName } from "./schema";

const others = { hint: null, expectation: null, birthday: null, photo: null };
const problem = (alias: string) =>
  buddyProfileInput.safeParse({ ...others, alias }).error?.issues[0]?.message;

test("reads aliases that only look different as the same", () => {
  for (const alias of ["mango", "man go", " Man-Go! ", "man\u200bgo"]) {
    expect(aliasKey(alias)).toBe(aliasKey("Mango"));
  }
  expect(aliasKey("มะปราง")).not.toBe(aliasKey("มะปรางค์"));
});

test("says what is wrong with an alias", () => {
  expect(problem("  ")).toMatch(/ตั้งชื่อ/);
  expect(problem("ก")).toMatch(/สั้นไป/);
  expect(problem("!!!")).toMatch(/สั้นไป/);
  expect(problem("ก".repeat(21))).toMatch(/ยาวไป/);
  expect(problem("ig.com/me")).toMatch(/ลิงก์/);
  // A dot is not a link, and an emoji counts once, as it does in Postgres.
  expect(problem("Mr.Comet")).toBeUndefined();
  expect(problem("🐱".repeat(20))).toBeUndefined();
  expect(problem("นักซิ่งสะพานลอย")).toBeUndefined();
});

test("knows the nickname and every part of the real name", () => {
  const names = ["มะปราง", "Somying Jaidee", null];
  for (const alias of ["มะ ปราง", "somying", "JAIDEE", "Somying Jaidee"]) {
    expect(isOwnName(alias, names)).toBe(true);
  }
  expect(isOwnName("มะปรางหวาน", names)).toBe(false);
});

test("stores what is left blank as empty", () => {
  const saved = buddyProfileInput.parse({
    ...others,
    alias: " a  b ",
    hint: " ",
  });
  expect(saved).toEqual({ ...others, alias: "a b" });
});
