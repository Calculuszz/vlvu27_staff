import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { MessageReport } from "@/lib/message-reports/schema";
import { openSender, reviewReport } from "./actions";
import { ReportBoard } from "./board";

vi.mock("./actions", () => ({ openSender: vi.fn(), reviewReport: vi.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const long = "ข้อความที่ยาวมากจนต้องย่อไว้ก่อน แล้วค่อยกดอ่านทั้งหมดทีหลัง";
const report = (
  n: number,
  more: Partial<MessageReport> = {},
): MessageReport => ({
  id: id(n),
  kind: "chat",
  body: `เรื่องที่ ${n}`,
  reason: "abusive",
  details: null,
  status: "waiting",
  reported: "8 ม.ค.",
  ...more,
});
const items = [
  report(1, { body: long }),
  report(2, { details: "เขาพูดแบบนี้บ่อย" }),
  report(3, { kind: "letter", reason: "private", status: "hidden" }),
  report(4, { status: "cleared" }),
];
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
/** Presses the main button of the open dialog. */
const confirm = (name: string) =>
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name }),
  );

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(reviewReport).mockReset();
  vi.mocked(openSender).mockReset();
});

test("lists reports from the chat and the letters", () => {
  render(<ReportBoard items={items} />);
  expect(screen.getAllByText("แชท 8 ม.ค.")).toHaveLength(3);
  expect(screen.getByText("จดหมายลับ 8 ม.ค.")).toBeInTheDocument();
  for (const label of ["รอตรวจ", "ซ่อนแล้ว", "ไม่พบปัญหา"]) {
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
  }
});

test("starts with the first that waits, and shows a long one only on request", () => {
  render(<ReportBoard items={items} />);
  expect(screen.getByRole("heading", { name: "กำลังตรวจ" })).toBeInTheDocument();
  expect(screen.queryByText(long)).toBeNull();
  press("อ่านทั้งข้อความ");
  expect(screen.getByText(long)).toBeInTheDocument();
  press(/เรื่องที่ 2/);
  expect(screen.queryByText(long)).toBeNull();
  expect(screen.getByText("เขาพูดแบบนี้บ่อย")).toBeInTheDocument();
});

test("asks before hiding, and says what will happen", async () => {
  render(<ReportBoard items={items} />);
  press("ซ่อนข้อความนี้");
  expect(screen.getByText(/ทั้งสองคนในคู่จะอ่าน/)).toBeInTheDocument();
  expect(reviewReport).not.toHaveBeenCalled();
  confirm("ซ่อนข้อความนี้");
  expect(await screen.findByText(/^ซ่อนแล้ว ทั้งสองคน/)).toBeInTheDocument();
  expect(reviewReport).toHaveBeenLastCalledWith({
    id: id(1),
    decision: "hidden",
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("can close a report, and bring back what was hidden", async () => {
  render(<ReportBoard items={items} />);
  press("ไม่พบปัญหา");
  confirm("ไม่พบปัญหา");
  expect(await screen.findByText(/^ปิดเรื่องแล้ว/)).toBeInTheDocument();
  press(/เรื่องที่ 3/);
  expect(screen.getByRole("heading", { name: "ตรวจแล้ว" })).toHaveFocus();
  press("เลิกซ่อน");
  confirm("เลิกซ่อน");
  expect(await screen.findByText(/^เลิกซ่อนแล้ว/)).toBeInTheDocument();
  expect(reviewReport).toHaveBeenLastCalledWith({
    id: id(3),
    decision: "cleared",
  });
});

test("says when a decision was not saved, and keeps asking", async () => {
  vi.mocked(reviewReport).mockResolvedValue("ทำรายการไม่สำเร็จ ลองอีกครั้ง");
  render(<ReportBoard items={items} />);
  press("ซ่อนข้อความนี้");
  confirm("ซ่อนข้อความนี้");
  expect(await screen.findByText(/ทำรายการไม่สำเร็จ/)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("shows the alias only on request, and forgets it with the next message", async () => {
  vi.mocked(openSender).mockResolvedValue({ alias: "Mango" });
  render(<ReportBoard items={items} />);
  expect(openSender).not.toHaveBeenCalled();
  press("ดูชื่อในวงการ");
  expect(await screen.findByText("Mango")).toBeInTheDocument();
  expect(openSender).toHaveBeenCalledWith(id(1));
  press(/เรื่องที่ 2/);
  expect(screen.queryByText("Mango")).toBeNull();
  expect(button("ดูชื่อในวงการ")).toBeInTheDocument();
});

test("always says who to turn to about self-harm", () => {
  render(<ReportBoard items={items} />);
  expect(screen.getByRole("link", { name: "1323" })).toHaveAttribute(
    "href",
    "tel:1323",
  );
  press("ส่งต่อให้ HR");
  expect(screen.getByRole("dialog")).toHaveTextContent(/ยังส่งเรื่องให้ HR เองไม่ได้/);
});

test("says when there is nothing to do", () => {
  const { rerender } = render(<ReportBoard items={items.slice(2)} />);
  expect(screen.getByText(/ตอนนี้ไม่ต้องทำอะไร/)).toBeInTheDocument();
  rerender(<ReportBoard items={[]} />);
  expect(
    screen.getByRole("heading", { name: "ไม่มีอะไรต้องตรวจ" }),
  ).toBeInTheDocument();
});
