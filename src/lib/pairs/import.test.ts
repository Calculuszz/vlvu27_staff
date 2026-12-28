import { expect, test } from "vitest";
import type { StaffPerson } from "@/lib/staff/admin";
import { FileProblem } from "@/lib/staff/import";
import { readPairFile } from "./import";
import { joinPairs, openPeople } from "./pairs";
import { person } from "./test-people";

const people: StaffPerson[] = [
  person(1),
  person(2),
  person(3, { email: "three@example.test" }),
  person(4, { active: false }),
  person(5, { nickname: "Twin" }),
  person(6, { nickname: "Twin", department: "HR" }),
];
const pairs = joinPairs(
  [{ id: "pair-1", buddy_id: "id-1", budder_id: "id-2" }],
  people,
);
const read = (text: string) =>
  readPairFile(new File([text], "pairs.csv"), people, pairs);
const problems = async (row: string) =>
  (await read(`Buddy,Budder\n${row}`)).wrong.flatMap((wrong) =>
    wrong.problems.map(({ message }) => message),
  );

test("finds people by name, student ID or email", async () => {
  const { rows, wrong } = await read(
    "ลำดับ,คนที่ 1,คนที่ 2\n1, Person 2 ,Three@Example.test\n\n2,680 000 0003,6800000006@student.chula.ac.th",
  );
  expect(wrong).toEqual([]);
  expect(
    rows.map(({ number, buddy, budder }) => [number, buddy.id, budder.id]),
  ).toEqual([
    [2, "id-2", "id-3"],
    [4, "id-3", "id-6"],
  ]);
});

test("says what is wrong with a row", async () => {
  expect(await problems(",Person 3")).toEqual(["ไม่มี Buddy"]);
  expect(await problems("Person 3,jane@gmail")).toEqual(["อีเมลไม่ครบ"]);
  expect(await problems("Person 3,Nobody")).toEqual([
    "ไม่มี Nobody ในรายชื่อ Staff",
  ]);
  expect(await problems("Person 3,Person 4")).toEqual([
    "Person 4 ถูกปิดไม่ให้เข้าเว็บอยู่",
  ]);
  expect(await problems("Person 3,Twin")).toEqual([
    "มี Twin 2 คน ใส่รหัสนิสิตหรืออีเมลแทนชื่อ",
  ]);
  expect(await problems("Person 3,Person 3")).toEqual(["เป็นคนเดียวกันทั้งสองช่อง"]);
  expect(await problems("Person 3,Person 2")).toEqual([
    "Person 2 เป็น Budder แล้วในเว็บ",
  ]);
});

test("the first row of someone who is there twice counts", async () => {
  const { rows, wrong } = await read(
    "Buddy,Budder\nPerson 2,Person 3\nPerson 3,Person 1\n6800000005,Person 3",
  );
  expect(rows).toHaveLength(2);
  expect(wrong).toMatchObject([
    { number: 4, problems: [{ message: "Person 3 เป็น Budder แล้วในแถว 2" }] },
  ]);
});

test("skips pairs that are there, and warns about others", async () => {
  const { rows, wrong, same } = await read(
    "Buddy,Budder\nPerson 1,Person 2\nPerson 2,Person 1",
  );
  expect([same, wrong]).toEqual([1, []]);
  expect(rows[0]!.warnings).toEqual([
    "อยู่ฝ่าย Workshop ทั้งคู่",
    "สองคนนี้เป็นคู่กันอยู่แล้วอีกทางหนึ่ง",
  ]);
});

test("refuses a file without both columns", async () => {
  await expect(read("Buddy\nPerson 1")).rejects.toThrow(FileProblem);
  await expect(read("Buddy,Budder\n")).rejects.toThrow(FileProblem);
});

test("knows who still needs a pair, and with which role", () => {
  expect(
    openPeople(people, pairs).map(({ id, open }) => [id, ...open]),
  ).toEqual([
    ["id-1", "budder"],
    ["id-2", "buddy"],
    ["id-3", "buddy", "budder"],
    ["id-5", "buddy", "budder"],
    ["id-6", "buddy", "budder"],
  ]);
});
