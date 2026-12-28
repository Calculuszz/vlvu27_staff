import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ChangeItem } from "@/lib/changes/schema";
import { deleteChange, saveChange } from "./actions";
import { ChangesBoard } from "./board";

vi.mock("./actions", () => ({ saveChange: vi.fn(), deleteChange: vi.fn() }));

const live: ChangeItem = {
  id: "00000000-0000-4000-8000-000000000001",
  heard: "ห้องประชุมเสียงดัง",
  done: "ติดประตูใหม่แล้ว",
  published: true,
};
const draft: ChangeItem = {
  id: "00000000-0000-4000-8000-000000000002",
  heard: "ปลั๊กไม่พอ",
  done: "",
  published: false,
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const tick = () =>
  screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));

beforeEach(() => {
  vi.mocked(saveChange).mockReset();
  vi.mocked(deleteChange).mockReset();
});
afterEach(() => vi.unstubAllGlobals());

test("publishes only after both checks are ticked", async () => {
  render(<ChangesBoard header={null} items={[]} />);
  type("คุณบอกว่า", "แอร์หนาวเกินไป");
  type("เราทำแล้ว", "ปรับเป็น 25 องศา");
  press("ลงให้ Staff เห็น");
  expect(screen.getByText(/ติ๊กให้ครบทั้งสองข้อ/)).toBeInTheDocument();
  expect(saveChange).not.toHaveBeenCalled();

  tick();
  press("ลงให้ Staff เห็น");
  expect(await screen.findByText(/Staff เห็นเรื่องนี้แล้ว/)).toBeInTheDocument();
  expect(saveChange).toHaveBeenCalledWith(
    expect.objectContaining({
      heard: "แอร์หนาวเกินไป",
      done: "ปรับเป็น 25 องศา",
      publish: true,
      confirmed: true,
    }),
  );
  expect(screen.getByLabelText("คุณบอกว่า")).toHaveValue("");
});

test("clears the checks when the text changes after them", () => {
  render(<ChangesBoard header={null} items={[]} />);
  type("คุณบอกว่า", "แอร์หนาวเกินไป");
  tick();
  type("เราทำแล้ว", "ปรับเป็น 25 องศา");
  screen.getAllByRole("checkbox").forEach((box) => {
    expect(box).not.toBeChecked();
  });
});

test("saves a half-written draft without the checks", async () => {
  render(<ChangesBoard header={null} items={[]} />);
  expect(screen.getByRole("button", { name: "บันทึกร่าง" })).toBeDisabled();
  type("คุณบอกว่า", "แอร์หนาวเกินไป");
  press("บันทึกร่าง");
  expect(await screen.findByText(/Staff ยังไม่เห็น/)).toBeInTheDocument();
  expect(saveChange).toHaveBeenCalledWith(
    expect.objectContaining({ done: "", publish: false, confirmed: false }),
  );
});

test("keeps the text and its id when saving fails", async () => {
  vi.mocked(saveChange)
    .mockResolvedValueOnce("มีข้อความที่ตรงกับสิ่งที่ Staff พิมพ์อยู่")
    .mockRejectedValueOnce(new Error("offline"));
  render(<ChangesBoard header={null} items={[]} />);
  type("คุณบอกว่า", "แอร์หนาวเกินไป");
  press("บันทึกร่าง");
  expect(await screen.findByText(/ตรงกับสิ่งที่ Staff พิมพ์/)).toBeInTheDocument();
  press("บันทึกร่าง");
  expect(await screen.findByText(/เชื่อมต่อไม่ได้/)).toBeInTheDocument();
  expect(screen.getByLabelText("คุณบอกว่า")).toHaveValue("แอร์หนาวเกินไป");
  const [first, second] = vi.mocked(saveChange).mock.calls;
  expect(first?.[0].id).toBe(second?.[0].id);
});

test("takes a published summary down without deleting it", async () => {
  render(<ChangesBoard header={null} items={[draft, live]} />);
  press("เอาลง");
  expect(await screen.findByText(/เก็บไว้เป็นร่าง/)).toBeInTheDocument();
  expect(saveChange).toHaveBeenCalledWith(
    expect.objectContaining({ id: live.id, publish: false }),
  );
});

test("deletes a draft only after asking", async () => {
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  vi.stubGlobal("confirm", confirm);
  render(<ChangesBoard header={null} items={[draft, live]} />);
  press("ลบร่าง");
  expect(deleteChange).not.toHaveBeenCalled();
  press("ลบร่าง");
  expect(await screen.findByText("ลบร่างแล้ว")).toBeInTheDocument();
  expect(deleteChange).toHaveBeenCalledWith(draft.id);
});
