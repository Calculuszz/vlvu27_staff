import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { joinPairs } from "@/lib/pairs/pairs";
import { person } from "@/lib/pairs/test-people";
import {
  changePair,
  endPair,
  getPairImpact,
  importPairs,
  setPair,
} from "./actions";
import { PairBoard } from "./board";

vi.mock("./actions", () => ({
  changePair: vi.fn(),
  endPair: vi.fn(),
  getPairImpact: vi.fn(),
  importPairs: vi.fn(),
  setPair: vi.fn(),
}));

const people = [
  person(1),
  person(2, { signed_in: false }),
  person(3, { department: "HR", faculty: "Science", year: "2" }),
  person(4, { active: false }),
  person(5),
];
const pairs = joinPairs(
  [
    { id: "pair-1", buddy_id: "id-1", budder_id: "id-2" },
    { id: "pair-2", buddy_id: "id-2", budder_id: "id-1" },
    { id: "pair-3", buddy_id: "id-3", budder_id: "id-4" },
  ],
  people,
);
const check = (name: RegExp) =>
  fireEvent.click(screen.getByRole("checkbox", { name }));
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.resetAllMocks();
  vi.mocked(getPairImpact).mockResolvedValue({
    messages: 48,
    letters: 0,
    missions: 0,
    points: 25,
  });
  render(<PairBoard pairs={pairs} people={people} />);
});

test("shows the pairs, and who still needs one", () => {
  expect(
    screen.getByText("จับคู่แล้ว 3 คู่ เหลืออีก 2 คนที่ยังมีคู่ไม่ครบ มี 1 คู่ที่มีคนออกแล้ว"),
  ).toBeVisible();
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows[0]).toHaveTextContent("รอPerson 2เข้าเว็บ");
  expect(rows[2]).toHaveTextContent("Person 4ออกแล้ว");
  expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  expect(screen.getByText("ขาด Budder")).toBeVisible();
});

test("pairs two people in the only way that is possible", async () => {
  press("จับคู่ที่เลือก");
  expect(screen.getByText("เลือก 2 คนก่อน")).toBeVisible();
  check(/Person 3/);
  expect(screen.getByText("HR · Science · ปี 2")).toBeVisible();
  check(/Person 5/);
  expect(screen.queryByRole("button", { name: /สลับ/ })).toBeNull();
  press("จับคู่ที่เลือก");
  // Person 3 is a buddy already.
  expect(setPair).toHaveBeenCalledExactlyOnceWith({
    buddy: "id-5",
    budder: "id-3",
  });
  expect(await screen.findByText("จับคู่ Person 5 กับ Person 3 แล้ว")).toBeVisible();
});

test("keeps the choice when pairing is refused", async () => {
  vi.mocked(setPair).mockResolvedValue("ไม่ได้");
  check(/Person 3/);
  check(/Person 5/);
  press("จับคู่ที่เลือก");
  expect(await screen.findByText("ไม่ได้")).toBeVisible();
  expect(screen.getByRole("checkbox", { name: /Person 5/ })).toBeChecked();
});

test("says what a change does before changing", async () => {
  press("แก้คู่ของ Person 1 กับ Person 2");
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByRole("heading")).toHaveTextContent("เปลี่ยนคู่ของPerson 1ไหม");
  expect(dialog.getByText(/คุยกันแล้ว 48 ข้อความ และมี 25 คะแนน/)).toBeVisible();
  fireEvent.change(dialog.getByLabelText("Budder คนใหม่"), {
    target: { value: "id-5" },
  });
  expect(dialog.getByText(/อยู่ฝ่าย Workshop ทั้งคู่/)).toBeVisible();
  expect(dialog.getByText("Person 2จะกลับไปอยู่ในรายชื่อที่ยังไม่มีคู่")).toBeVisible();
  expect(changePair).not.toHaveBeenCalled();
  press("เปลี่ยนคู่");
  expect(changePair).toHaveBeenCalledExactlyOnceWith({
    pair_id: "pair-1",
    stays: "id-1",
    joins: "id-5",
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("without anyone new, the pair only ends", async () => {
  press("แก้คู่ของ Person 3 กับ Person 4");
  await screen.findByRole("dialog");
  // Only the one who is still here can stay.
  expect(screen.queryByLabelText("คนที่อยู่ต่อ")).toBeNull();
  press("เปลี่ยนคู่");
  expect(endPair).toHaveBeenCalledExactlyOnceWith("pair-3");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("does not open the dialog without knowing what the change does", async () => {
  vi.mocked(getPairImpact).mockResolvedValue("ไม่ได้");
  press("แก้คู่ของ Person 1 กับ Person 2");
  expect(await screen.findByText("ไม่ได้")).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("shows a file before importing the good pairs", async () => {
  fireEvent.change(
    document.querySelector<HTMLInputElement>("input[type=file]")!,
    {
      target: {
        files: [
          new File(
            ["Buddy,Budder\nPerson 5,Person 3\nPerson 1,Person 5"],
            "pairs.csv",
          ),
        ],
      },
    },
  );
  expect(await screen.findByText("Person 1 เป็น Buddy แล้วในเว็บ")).toBeVisible();
  expect(importPairs).not.toHaveBeenCalled();
  press("นำเข้า 1 คู่ที่ถูก");
  expect(importPairs).toHaveBeenCalledExactlyOnceWith([
    { buddy: "id-5", budder: "id-3" },
  ]);
  expect(await screen.findByText("นำเข้าแล้ว 1 คู่")).toBeVisible();
});
