import { expect, test } from "vitest";
import { findPeople, similarPeople } from "./match";
import type { Person } from "./schema";

const people: Person[] = [
  ["ต้นข้าว", "Workshop"],
  ["ข้าวฟ่าง", "Merch"],
  ["Mint", "Workshop"],
  ["โอม", null],
].map(([name, department], index) => ({
  id: `00000000-0000-4000-8000-00000000000${index}`,
  name: name!,
  department: department ?? null,
  is_me: false,
  detail: null,
}));
const names = (list: Person[]) => list.map(({ name }) => name);

test("finds people by part of a name or by department", () => {
  expect(names(findPeople(people, "ข้าว"))).toEqual(["ต้นข้าว", "ข้าวฟ่าง"]);
  expect(names(findPeople(people, " mint "))).toEqual(["Mint"]);
  expect(names(findPeople(people, "work"))).toEqual(["ต้นข้าว", "Mint"]);
  expect(findPeople(people, "  ")).toEqual([]);
});

test("suggests names that look alike", () => {
  expect(findPeople(people, "ข้าวหอม")).toEqual([]);
  expect(names(similarPeople(people, "ข้าวหอม"))).toEqual(["ต้นข้าว", "ข้าวฟ่าง"]);
  expect(names(similarPeople(people, "Mind"))).toEqual(["Mint"]);
  expect(similarPeople(people, "xyz")).toEqual([]);
});
