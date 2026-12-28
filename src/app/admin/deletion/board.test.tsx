import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { DeletionDuty, DeletionItem } from "@/lib/deletion/data";
import { approveDeletion, deleteData } from "./actions";
import { DeletionBoard } from "./board";

vi.mock("./actions", () => ({ approveDeletion: vi.fn(), deleteData: vi.fn() }));

const approved: DeletionItem = {
  kind: "participants",
  ref: "00000000-0000-4000-8000-000000000001",
  status: "approved",
  overdue: false,
  name: "รายการว่าใครตอบ Mood Check รอบที่ 1",
  note: "ผลสรุปของรอบยังอยู่",
  due: "ปิดรอบแล้ว",
};
const waiting: DeletionItem = {
  ...approved,
  kind: "requests",
  ref: "2027-02-05",
  status: "waiting",
  overdue: true,
  name: "คำขอคุยกับ HR ที่ปิดเรื่องแล้ว 1 เรื่อง",
  due: "5 ก.พ.",
};
const show = (duty: DeletionDuty) =>
  render(
    <DeletionBoard duty={duty} items={[approved, waiting]} records={[]} />,
  );
const button = (name: string) => screen.getByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  vi.mocked(approveDeletion).mockReset();
  vi.mocked(deleteData).mockReset();
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

test("the admin deletes only what is approved, after typing the word", async () => {
  show("admin");
  expect(button(`ลบข้อมูล ${waiting.name}`)).toBeDisabled();
  expect(screen.getByText("เกินกำหนดแล้ว")).toBeInTheDocument();

  fireEvent.click(button(`ลบข้อมูล ${approved.name}`));
  const confirm = dialog().getByRole("button", { name: "ลบข้อมูล" });
  expect(confirm).toBeDisabled();
  fireEvent.change(dialog().getByRole("textbox"), {
    target: { value: "ลบข้อมูล" },
  });
  fireEvent.click(confirm);
  await vi.waitFor(() =>
    expect(deleteData).toHaveBeenCalledWith(
      { kind: "participants", ref: approved.ref },
      "ลบข้อมูล",
    ),
  );
  await vi.waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

test("the head of HR approves, and is asked first", async () => {
  vi.mocked(approveDeletion).mockResolvedValueOnce("เปลี่ยนไปแล้ว");
  show("approver");
  expect(button(`อนุมัติ ${approved.name}`)).toBeDisabled();
  fireEvent.click(button(`อนุมัติ ${waiting.name}`));
  expect(approveDeletion).not.toHaveBeenCalled();
  fireEvent.click(dialog().getByRole("button", { name: "อนุมัติ" }));
  expect(await dialog().findByText("เปลี่ยนไปแล้ว")).toBeInTheDocument();
  expect(approveDeletion).toHaveBeenCalledWith({
    kind: "requests",
    ref: "2027-02-05",
  });
});

test("cancelling deletes nothing", () => {
  show("admin");
  fireEvent.click(button(`ลบข้อมูล ${approved.name}`));
  fireEvent.click(dialog().getByRole("button", { name: "ยกเลิก" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(deleteData).not.toHaveBeenCalled();
});
