import { expect, test } from "vitest";
import { problemsOf } from "./check";

const now = new Date("2027-01-10T12:00:00+07:00");
const event = {
  kind: "event" as const,
  title: "ประชุมสามัญ",
  body: "",
  day: "2027-01-13",
  clock: "17:00",
  place: "หอประชุม",
};

test("a complete event has no problems, and details are optional", () => {
  expect(problemsOf(event, now)).toEqual({});
});

test("an event needs a name, a day, a time and a place", () => {
  const empty = { ...event, title: " ", day: null, clock: null, place: "" };
  expect(Object.keys(problemsOf(empty, now))).toEqual([
    "title",
    "day",
    "clock",
    "place",
  ]);
});

test("news needs a title and a text, and nothing of an event", () => {
  const news = { ...event, kind: "news" as const, day: null, place: "" };
  expect(Object.keys(problemsOf(news, now))).toEqual(["body"]);
});

test("a day in the past is refused, with a hint about the year", () => {
  expect(problemsOf({ ...event, day: "2026-01-13" }, now)).toEqual({
    day: "วันที่นี้ผ่านไปแล้ว ตรวจปีอีกครั้ง",
  });
});

test("later today is fine, earlier today is not", () => {
  const today = { ...event, day: "2027-01-10" };
  expect(problemsOf(today, now)).toEqual({});
  expect(problemsOf({ ...today, clock: "11:59" }, now)).toEqual({
    clock: "เวลานี้ผ่านไปแล้ว",
  });
});

test("an event that is over can be corrected, but not moved into the past", () => {
  const over = { ...event, day: "2027-01-05" };
  expect(problemsOf({ ...over, place: "ลานหน้าตึก" }, now, over)).toEqual({});
  expect(problemsOf({ ...over, clock: "18:00" }, now, over)).toHaveProperty(
    "day",
  );
});
