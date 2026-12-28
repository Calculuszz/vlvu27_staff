import { expect, test } from "vitest";
import { forDepartment, levelsOf, type RoundResults, trendOf } from "./results";
import type { Question } from "./schema";

const battery = (id: string, prompt = "วันนี้แบตเหลือเท่าไร"): Question => ({
  id,
  type: "image",
  prompt,
  required: true,
  // Out of order on purpose: the picture decides the level.
  options: [
    { id: "full", label: "เต็มเปี่ยม", image: "battery-5" },
    { id: "empty", label: "แบตหมด", image: "battery-1" },
  ],
});
const round = (
  number: number,
  question: Question,
  counts: Record<string, number> | null,
): RoundResults => ({
  round: number,
  responses: counts && 5,
  questions: [question],
  departments: [],
  results: counts && {
    [question.id]: {
      answered: Object.values(counts).reduce((a, b) => a + b, 0),
      counts,
      texts: [],
    },
  },
});

test("the trend averages the same question in every round, oldest first", () => {
  const rounds = [
    round(4, battery("new-id"), { full: 3, empty: 2 }),
    round(3, battery("a"), null),
    round(2, battery("a", "คำถามอื่น"), { full: 5 }),
    round(1, battery("a"), { empty: 5 }),
  ];
  expect(trendOf(battery("new-id"), rounds)).toEqual([
    { round: 1, responses: 5, average: 1 },
    { round: 2, responses: 5, average: null },
    { round: 3, responses: null, average: null },
    { round: 4, responses: 5, average: 3.4 },
  ]);
});

test("a round where everyone skipped the question has no average", () => {
  expect(trendOf(battery("a"), [round(1, battery("a"), {})])).toEqual([
    { round: 1, responses: 5, average: null },
  ]);
});

test("only battery pictures and scores have levels", () => {
  expect(
    levelsOf({ id: "s", type: "score", prompt: "?", required: true, max: 5 }),
  ).toHaveLength(5);
  const photos = battery("a");
  if (photos.type === "image") photos.options[0]!.image = "photo.png";
  expect(levelsOf(photos)).toBeNull();
});

test("a department has its own trend, with gaps where it is hidden", () => {
  const shown = round(2, battery("a"), { full: 5, empty: 5 });
  shown.departments = [
    {
      name: "ฝ่ายวิชาการ",
      responses: 5,
      results: { a: { answered: 5, counts: { full: 5 }, texts: [] } },
    },
  ];
  const rounds = [shown, round(1, battery("a"), { empty: 6 })];
  expect(
    trendOf(
      battery("a"),
      rounds.map((r) => forDepartment(r, "ฝ่ายวิชาการ")),
    ),
  ).toEqual([
    { round: 1, responses: null, average: null },
    { round: 2, responses: 5, average: 5 },
  ]);
});
