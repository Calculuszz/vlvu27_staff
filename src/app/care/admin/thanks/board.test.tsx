import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { ReportedThanks } from "@/lib/thanks/schema";
import { reviewThanks } from "./actions";
import { ThanksBoard } from "./board";

vi.mock("./actions", () => ({ reviewThanks: vi.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const items: ReportedThanks[] = [
  { id: id(1), message: "หนึ่ง", reason: "abusive", status: "waiting" },
  { id: id(2), message: "สอง", reason: "other", status: "hidden" },
];
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => vi.mocked(reviewThanks).mockReset());

test("hides a reported message, and can bring one back", async () => {
  render(<ThanksBoard items={items} />);
  expect(screen.getByText("หยาบคายหรือคุกคาม")).toBeInTheDocument();
  press("ซ่อน");
  expect(await screen.findByText(/คนรับจะไม่เห็น/)).toBeInTheDocument();
  expect(reviewThanks).toHaveBeenLastCalledWith({
    id: id(1),
    decision: "hidden",
  });
  press("เลิกซ่อน");
  expect(await screen.findByText(/กลับมาเห็น/)).toBeInTheDocument();
  expect(reviewThanks).toHaveBeenLastCalledWith({
    id: id(2),
    decision: "cleared",
  });
});

test("says when a decision was not saved", async () => {
  vi.mocked(reviewThanks).mockResolvedValue("บันทึกไม่สำเร็จ ลองอีกครั้ง");
  render(<ThanksBoard items={items} />);
  press("ไม่พบปัญหา");
  expect(await screen.findByText(/บันทึกไม่สำเร็จ/)).toBeInTheDocument();
});

test("says when nothing was reported", () => {
  render(<ThanksBoard items={[]} />);
  expect(screen.getByText("ยังไม่มีข้อความถูกรายงาน")).toBeInTheDocument();
});
