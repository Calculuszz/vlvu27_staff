import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { ReceivedThanks } from "@/lib/thanks/schema";
import { reportThanks } from "./actions";
import { ThanksList } from "./list";

vi.mock("./actions", () => ({ reportThanks: vi.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const plain = { song: null, has_picture: false };
const messages: ReceivedThanks[] = [
  {
    ...plain,
    id: id(1),
    message: "ขอบคุณนะ",
    sender_name: "ต้นข้าว",
    status: "new",
  },
  {
    ...plain,
    id: id(2),
    message: "เก่งมาก",
    sender_name: null,
    status: "cleared",
  },
  { ...plain, id: id(3), message: null, sender_name: null, status: "reported" },
];
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.mocked(reportThanks).mockReset();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  render(<ThanksList messages={messages} />);
});

test("shows who each message is from, and what became of a report", () => {
  expect(screen.getByText("จาก ต้นข้าว")).toBeInTheDocument();
  expect(screen.getByText("จาก ไม่ระบุชื่อ")).toBeInTheDocument();
  expect(screen.getByText(/ไม่พบปัญหา/)).toBeInTheDocument();
  expect(screen.getByText("คุณรายงานข้อความนี้แล้ว")).toBeInTheDocument();
  // Only the first message can still be reported.
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

test("asks for a reason before it reports", async () => {
  press("รายงานข้อความจาก ต้นข้าว");
  press("ส่งรายงาน");
  expect(screen.getByRole("alert")).toHaveTextContent("เลือกเหตุผล");
  expect(reportThanks).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("radio", { name: "หยาบคายหรือคุกคาม" }));
  press("ส่งรายงาน");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(reportThanks).toHaveBeenCalledWith({ id: id(1), reason: "abusive" });
});

test("keeps the sheet open when the report did not arrive", async () => {
  vi.mocked(reportThanks).mockRejectedValue(new Error("offline"));
  press("รายงานข้อความจาก ต้นข้าว");
  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  press("ส่งรายงาน");
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
});
