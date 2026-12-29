import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { signedOut } from "@/lib/staff/messages";
import { saveFoods } from "./actions";
import { FoodsForm } from "./form";

vi.mock("./actions", () => ({ saveFoods: vi.fn() }));

const type = (value: string) =>
  fireEvent.change(screen.getByLabelText("เพิ่มทีละอย่าง"), {
    target: { value },
  });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(saveFoods).mockReset();
});

test("adds, takes away and saves foods, with the one still in the box", async () => {
  render(<FoodsForm saved={["ข้าวมันไก่"]} />);
  type(" ชาเย็น ");
  press("เพิ่ม");
  expect(screen.getByLabelText("เพิ่มทีละอย่าง")).toHaveValue("");
  type("ชาเย็น");
  fireEvent.keyDown(screen.getByLabelText("เพิ่มทีละอย่าง"), { key: "Enter" });
  screen.getByText("ใส่แล้ว 2 จาก 5");
  press("เอา ข้าวมันไก่ ออก");
  type("หมูปิ้ง, ส้มตำ");
  press("บันทึก");
  await screen.findByText("บันทึกแล้ว");
  expect(saveFoods).toHaveBeenCalledWith(["ชาเย็น", "หมูปิ้ง", "ส้มตำ"]);

  press("เอา ส้มตำ ออก");
  expect(screen.queryByText("บันทึกแล้ว")).toBeNull();
});

test("does not take a sixth food", () => {
  render(<FoodsForm saved={["a", "b", "c", "d", "e"]} />);
  type("f");
  screen.getByText("ใส่ได้ 5 อย่าง เอาบางอย่างออกก่อน");
  press("เพิ่ม");
  press("บันทึก");
  expect(saveFoods).not.toHaveBeenCalled();
  expect(screen.getByLabelText("เพิ่มทีละอย่าง")).toHaveValue("f");
  press("เอา a ออก");
  press("เพิ่ม");
  screen.getByRole("button", { name: "เอา f ออก" });
});

test("keeps the list when it could not be saved", async () => {
  render(<FoodsForm saved={["ชาเย็น"]} />);
  vi.mocked(saveFoods).mockRejectedValueOnce(new Error("offline"));
  press("บันทึก");
  await screen.findByText("ยังบันทึกไม่สำเร็จ");
  await screen.findByRole("button", { name: "บันทึก" });

  vi.mocked(saveFoods).mockResolvedValueOnce(signedOut);
  press("บันทึก");
  await screen.findByRole("heading", { name: "เข้าสู่ระบบอีกครั้ง" });
  screen.getByText("ใส่แล้ว 1 จาก 5");
});
