import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { AdminClip } from "@/lib/clips/schema";
import { keepClip, moveClip, saveClip, setClipHidden } from "./actions";
import { ClipsBoard } from "./board";

vi.mock("./actions", () => ({
  keepClip: vi.fn(),
  saveClip: vi.fn(),
  setClipHidden: vi.fn(),
  moveClip: vi.fn(),
}));

const clip = (n: number, more: Partial<AdminClip> = {}): AdminClip => ({
  id: `20000000-0000-4000-8000-00000000000${n}`,
  video: `700000000000000000${n}`,
  caption: `Clip ${n}`,
  hidden: false,
  failed: false,
  ...more,
});
const items = [clip(1), clip(2, { hidden: true }), clip(3, { failed: true })];
const link = (n: number) =>
  `https://www.tiktok.com/@a/video/${clip(n).video}?web_id=whoShared`;
const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
const player = () => document.querySelector("iframe");

beforeEach(() => {
  vi.mocked(keepClip).mockReset();
  vi.mocked(saveClip).mockReset();
  vi.mocked(setClipHidden).mockReset();
  vi.mocked(moveClip).mockReset();
  // jsdom has none.
  Element.prototype.scrollIntoView = vi.fn();
});

test("shows the clip before it is saved, and saves only its number", async () => {
  render(<ClipsBoard items={items} />);
  expect(player()).toBeNull();
  type("ลิงก์คลิปจาก TikTok", link(4));
  expect(player()!.src).toContain(clip(4).video);
  expect(saveClip).not.toHaveBeenCalled();
  type("ชื่อคลิป", " ตลกมาก ");
  await press("เพิ่มคลิป");
  expect(saveClip).toHaveBeenCalledExactlyOnceWith({
    id: expect.any(String),
    video: clip(4).video,
    caption: "ตลกมาก",
  });
  expect(screen.getByText(/เพิ่มคลิปแล้ว/)).toBeInTheDocument();
  expect(field("ลิงก์คลิปจาก TikTok")).toHaveValue("");
});

test("says what to do with a short link, a wrong one and one that is there", async () => {
  render(<ClipsBoard items={items} />);
  type("ชื่อคลิป", "x");
  type("ลิงก์คลิปจาก TikTok", "https://vt.tiktok.com/ZSabc/");
  expect(screen.getByText(/ลิงก์สั้นไม่มีเลขของคลิป/)).toBeInTheDocument();
  type("ลิงก์คลิปจาก TikTok", "https://example.com");
  expect(screen.getByText(/ใช้ลิงก์เต็ม/)).toBeInTheDocument();
  type("ลิงก์คลิปจาก TikTok", link(2));
  expect(screen.getByText("มีคลิปนี้แล้ว ลำดับที่ 2 ซึ่งซ่อนอยู่")).toBeInTheDocument();
  await press("เพิ่มคลิป");
  expect(saveClip).not.toHaveBeenCalled();
});

test("a refused clip keeps what was typed, and its ID", async () => {
  vi.mocked(saveClip).mockResolvedValueOnce("บันทึกไม่สำเร็จ ลองอีกครั้ง");
  render(<ClipsBoard items={[]} />);
  type("ลิงก์คลิปจาก TikTok", link(4));
  type("ชื่อคลิป", "x");
  await press("เพิ่มคลิป");
  expect(screen.getByRole("alert")).toHaveTextContent("บันทึกไม่สำเร็จ");
  await press("เพิ่มคลิป");
  const [first, second] = vi.mocked(saveClip).mock.calls;
  expect(second).toEqual(first);
});

test("hides, shows and moves a clip", async () => {
  render(<ClipsBoard items={items} />);
  await press("ซ่อน Clip 1");
  expect(setClipHidden).toHaveBeenLastCalledWith(clip(1).id, true);
  await press("เลิกซ่อน Clip 2");
  expect(setClipHidden).toHaveBeenLastCalledWith(clip(2).id, false);
  await press("เลื่อนลง Clip 1");
  expect(moveClip).toHaveBeenLastCalledWith(clip(1).id, false);
  expect(screen.getByRole("button", { name: "เลื่อนขึ้น Clip 1" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "เลื่อนลง Clip 3" })).toBeDisabled();
});

test("a clip that Staff could not open can be checked and kept", async () => {
  render(<ClipsBoard items={items} />);
  expect(screen.getByText("Staff เปิดไม่ได้")).toBeInTheDocument();
  await press("ดูตัวอย่างและแก้ Clip 3");
  expect(player()!.src).toContain(clip(3).video);
  expect(screen.queryByLabelText("ลิงก์คลิปจาก TikTok")).toBeNull();
  type("ชื่อคลิป", "New name");
  await press("บันทึกชื่อคลิป");
  expect(saveClip).toHaveBeenCalledWith({
    id: clip(3).id,
    video: clip(3).video,
    caption: "New name",
  });
  await press("ยังเปิดได้ Clip 3");
  expect(keepClip).toHaveBeenCalledWith(clip(3).id);
  // Another admin may have hidden it in the meantime.
  expect(setClipHidden).not.toHaveBeenCalled();
});
