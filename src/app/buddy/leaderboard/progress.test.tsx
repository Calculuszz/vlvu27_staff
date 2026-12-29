import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ProgressRow } from "@/lib/missions/progress";
import { Progress } from "./progress";

const chat = "00000000-0000-4000-8000-000000000001";

/** Weeks in order: x is done, - was missed, o is open and s is a special one. */
function rows(pattern: string): ProgressRow[] {
  let total = 0;
  let weekNo = 0;
  let before = "";
  return [...pattern].map((mark) => {
    const special = mark === "s";
    const points = special ? 20 : mark !== "x" ? 0 : before === "x" ? 15 : 10;
    total += points;
    if (!special) {
      weekNo += 1;
      before = mark;
    }
    return {
      kind: special ? "special" : "weekly",
      weekNo: special ? null : weekNo,
      open: mark === "o",
      done: points > 0,
      points,
      total,
    };
  });
}
const show = (pattern: string, ranked = true) =>
  render(<Progress rows={rows(pattern)} chat={chat} ranked={ranked} />);
const weeks = () =>
  screen.queryAllByText(/^สัปดาห์ที่ \d/).map((text) => text.textContent);
const figure = (label: string) =>
  screen.getByText(label).nextElementSibling?.textContent;

test("says what became of each week, the points and the streak", () => {
  show("xx-xo");
  expect(weeks()).toEqual([
    "สัปดาห์ที่ 1 สำเร็จ ได้ 10 คะแนน",
    "สัปดาห์ที่ 2 สำเร็จ ได้ 15 คะแนน",
    "สัปดาห์ที่ 3 ไม่สำเร็จ",
    "สัปดาห์ที่ 4 สำเร็จ ได้ 10 คะแนน",
    "สัปดาห์ที่ 5 กำลังเปิดอยู่",
  ]);
  expect(figure("คะแนนสะสม")).toBe("35 คะแนน");
  expect(figure("ทำต่อเนื่อง")).toBe("1 สัปดาห์");
});

test.each([
  ["xxxx", 4],
  ["xxxo", 3],
  ["xxx-", 0],
  ["xxx-o", 0],
  ["xxsx", 3],
])("the streak of %s is %i", (pattern, streak) => {
  show(pattern);
  expect(figure("ทำต่อเนื่อง")).toBe(`${streak} สัปดาห์`);
});

test("a week that never was ends the streak, as in the score", () => {
  const all = rows("xxx").filter(({ weekNo }) => weekNo !== 2);
  render(<Progress rows={all} chat={chat} ranked />);
  expect(figure("ทำต่อเนื่อง")).toBe("1 สัปดาห์");
});

test("special missions are not a week but count", () => {
  show("xs", false);
  expect(weeks()).toHaveLength(1);
  expect(figure("คะแนนสะสม")).toBe("30 คะแนน");
  expect(screen.getByText(/ภารกิจพิเศษ 1 ภารกิจ 20 คะแนน/)).toBeVisible();
  expect(screen.queryByText(/วันที่อัปเดตล่าสุด/)).toBeNull();
});

test.each(["", "o"])("before the first one it invites to it", (pattern) => {
  show(pattern);
  expect(screen.queryByText("คะแนนสะสม")).toBeNull();
  expect(screen.getByRole("link", { name: "ดูภารกิจ" })).toHaveAttribute(
    "href",
    `/buddy/missions?chat=${chat}`,
  );
});
