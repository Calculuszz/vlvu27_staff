import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import {
  type Participation,
  visitText,
  type WeekParticipation,
} from "@/lib/participation/schema";
import { ParticipationBoard } from "./board";

const today = "2027-01-15";
type State = Participation["people"][number]["state"];
const pair = (
  names: [string, string],
  {
    states = ["joined", "joined"],
    departments = ["Workshop", "Merch"],
    ...more
  }: Partial<Participation> & {
    states?: [State, State];
    departments?: [string, string];
  } = {},
): Participation => ({
  id: names.join(),
  people: names.map((name, n) => ({
    name,
    department: departments[n]!,
    state: states[n]!,
  })),
  done: 2,
  total: 3,
  score: 25,
  talked: true,
  quiet: false,
  lastVisit: today,
  ...more,
});
const pairs = [
  pair(["มะปราง", "ต้นข้าว"]),
  pair(["ภูมิ", "ใบเตย"], { quiet: true, departments: ["HR", "HR"] }),
  pair(["นัท", "แพรว"], {
    done: 0,
    score: 0,
    states: ["joined", "waiting"],
    talked: false,
  }),
];
const weeks: WeekParticipation[] = [
  { weekNo: 1, endsOn: "2027-01-10", open: false, pairs: 2 },
  { weekNo: 2, endsOn: "2027-01-17", open: true, pairs: 1 },
];
const show = (shown = pairs) =>
  render(<ParticipationBoard pairs={shown} weeks={weeks} today={today} />);
const names = () =>
  screen.queryAllByRole("rowheader").map((row) => row.textContent);
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

test("shows every pair with its numbers", () => {
  show();
  const row = screen.getByRole("row", { name: /มะปราง กับ ต้นข้าว/ });
  expect(
    within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent),
  ).toEqual(["2 จาก 3", "25", "วันนี้"]);
  expect(names()).toHaveLength(3);
  expect(names()[2]).toContain("ยังไม่เคยคุยกันในแชท");
});

test("says which week is still open", () => {
  show();
  expect(screen.getByText("สัปดาห์ที่ 2 ยังเปิดอยู่ถึง 17 ม.ค.")).toBeInTheDocument();
  expect(screen.queryByText(/สัปดาห์ที่ 1 ยังเปิด/)).toBeNull();
});

test("one press finds the pairs that have done nothing", () => {
  show();
  choose("ฝ่าย", "HR");
  fireEvent.click(screen.getByRole("button", { name: "ดูรายชื่อ" }));
  expect(names()).toEqual([expect.stringContaining("นัท กับ แพรว")]);
  expect(screen.getByRole("region", { name: /การเข้าร่วม/ })).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("เจอ 1 คู่");
});

test.each([
  ["แสดง", "waiting", "นัท กับ แพรว"],
  ["แสดง", "quiet", "ภูมิ กับ ใบเตย"],
  ["ฝ่าย", "HR", "ภูมิ กับ ใบเตย"],
])("the list %s can show only %s", (label, value, name) => {
  show();
  choose(label, value);
  expect(names()).toEqual([expect.stringContaining(name)]);
});

test("says when no pair fits, and when there are none at all", () => {
  const { unmount } = show();
  choose("แสดง", "quiet");
  choose("ฝ่าย", "Merch");
  expect(screen.getByText("ไม่มีคู่แบบที่เลือก")).toBeInTheDocument();
  unmount();
  show([]);
  expect(screen.getByRole("link", { name: "ไปหน้าจัดการคู่" })).toHaveAttribute(
    "href",
    "/buddy/admin/pairs",
  );
});

test.each([
  [{ lastVisit: "2027-01-14" }, "เมื่อวาน"],
  [{ lastVisit: "2026-12-31" }, "15 วันก่อน"],
  [{ lastVisit: null }, "ไม่มีข้อมูล"],
  [{ states: ["waiting", "joined"] as [State, State] }, "Aยังไม่เคยเข้า"],
  [{ states: ["waiting", "waiting"] as [State, State] }, "ยังไม่เคยเข้าทั้งคู่"],
  [{ states: ["waiting", "left"] as [State, State] }, "Bออกแล้ว"],
])("%j is said as %s", (more, text) => {
  expect(visitText(pair(["A", "B"], more), today)).toBe(text);
});
