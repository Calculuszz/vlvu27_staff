import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { ReportedThanks } from "@/lib/thanks/schema";
import { reviewThanks } from "./actions";
import { ThanksBoard } from "./board";

vi.mock("./actions", () => ({ reviewThanks: vi.fn() }));

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const plain = { song: null, has_picture: false, withdrawn: false };
const items: ReportedThanks[] = [
  { ...plain, id: id(1), message: "หนึ่ง", reason: "abusive", status: "waiting" },
  { ...plain, id: id(2), message: "สอง", reason: "other", status: "hidden" },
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

test("shows what was attached, and deletes what the sender took back", async () => {
  const song = "https://www.youtube.com/watch?v=abcdefghi-_";
  render(
    <ThanksBoard
      items={[
        { ...items[0]!, message: "", song, has_picture: true, withdrawn: true },
      ]}
    />,
  );
  expect(screen.getByRole("link", { name: /YouTube/ })).toHaveAttribute(
    "href",
    song,
  );
  expect(screen.getByRole("img")).toHaveAttribute(
    "src",
    `/care/thanks/picture/${id(1)}`,
  );
  expect(screen.getByText(/ผู้ส่งดึงกลับแล้ว/)).toBeInTheDocument();
  press("ไม่พบปัญหา ลบเลย");
  expect(await screen.findByText(/ลบข้อความที่ผู้ส่ง/)).toBeInTheDocument();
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
