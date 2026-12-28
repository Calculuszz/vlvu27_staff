import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { FeedbackItem } from "@/lib/feedback/schema";
import { reviewFeedback } from "./actions";
import { FeedbackBoard } from "./board";

vi.mock("./actions", () => ({ reviewFeedback: vi.fn() }));

const items: FeedbackItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    message: "อยากให้ประชุมเริ่มตรงเวลา",
    category: null,
    topic: null,
    status: "new",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    message: "ขอปลั๊กเพิ่ม",
    category: "place",
    topic: null,
    status: "considering",
  },
];
const open = (message: string) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp(message) }));
const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = () =>
  fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));

beforeEach(() => {
  vi.mocked(reviewFeedback).mockReset();
  render(<FeedbackBoard items={items} />);
});

test("opens a message and saves its category and status", async () => {
  open("อยากให้ประชุมเริ่มตรงเวลา");
  expect(screen.getByRole("heading", { name: "จัดการความเห็นนี้" })).toHaveFocus();
  pick("หมวด", "work");
  pick("สถานะ", "considering");
  save();

  expect(await screen.findByText("บันทึกแล้ว")).toBeInTheDocument();
  expect(reviewFeedback).toHaveBeenCalledWith({
    id: items[0]?.id,
    category: "work",
    topic: null,
    status: "considering",
  });
});

test("saves a topic only with the other category", async () => {
  open("ขอปลั๊กเพิ่ม");
  expect(screen.queryByLabelText(/หัวข้อ/)).not.toBeInTheDocument();
  pick("หมวด", "other");
  fireEvent.change(screen.getByLabelText(/หัวข้อ/), {
    target: { value: "อุปกรณ์" },
  });
  save();
  await screen.findByText("บันทึกแล้ว");
  expect(reviewFeedback).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: "other", topic: "อุปกรณ์" }),
  );

  pick("หมวด", "place");
  save();
  await screen.findByText("บันทึกแล้ว");
  expect(reviewFeedback).toHaveBeenLastCalledWith(
    expect.objectContaining({ category: "place", topic: null }),
  );
});

test("starts from what is stored when another message is opened", () => {
  open("อยากให้ประชุมเริ่มตรงเวลา");
  pick("สถานะ", "done");
  open("ขอปลั๊กเพิ่ม");
  expect(screen.getByLabelText("หมวด")).toHaveValue("place");
  expect(screen.getByLabelText("สถานะ")).toHaveValue("considering");
});

test("keeps the choices and says so when saving fails", async () => {
  vi.mocked(reviewFeedback).mockRejectedValueOnce(new Error("offline"));
  open("ขอปลั๊กเพิ่ม");
  pick("สถานะ", "done");
  save();

  expect(await screen.findByText(/เน็ตหลุดระหว่างบันทึก/)).toBeInTheDocument();
  expect(screen.queryByText("บันทึกแล้ว")).not.toBeInTheDocument();
  expect(screen.getByLabelText("สถานะ")).toHaveValue("done");
});
