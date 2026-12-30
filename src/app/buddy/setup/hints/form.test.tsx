import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { MyHint } from "@/lib/hints/schema";
import { saveHints } from "./actions";
import { HintsForm } from "./form";

const router = { push: vi.fn(), refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("./actions", () => ({ saveHints: vi.fn() }));

const hints: MyHint[] = [
  { number: 1, body: "ห้องสมุด", sent: true },
  { number: 2, body: "ร่ม", sent: false },
  { number: 3, body: null, sent: false },
  { number: 4, body: null, sent: false },
];
const save = () =>
  fireEvent.click(screen.getByRole("button", { name: "บันทึกคำใบ้" }));

beforeEach(() => vi.resetAllMocks());

test("a hint that was sent can only be read, and the others are saved", async () => {
  render(<HintsForm hints={hints} />);
  screen.getByText("ห้องสมุด");
  expect(screen.getAllByRole("textbox")).toHaveLength(3);
  fireEvent.change(screen.getByLabelText(/เรื่องที่เพื่อนชอบแซวเรา/), {
    target: { value: "หลับในรถ" },
  });
  save();
  await screen.findByText("บันทึกแล้ว");
  expect(saveHints).toHaveBeenCalledWith(["ห้องสมุด", "ร่ม", "หลับในรถ", ""]);
  expect(router.push).not.toHaveBeenCalled();
});

test("goes on after the first time, also without writing", async () => {
  render(<HintsForm hints={hints} next="/buddy" />);
  expect(screen.getByRole("link", { name: "ไว้เขียนทีหลัง" })).toHaveAttribute(
    "href",
    "/buddy",
  );
  save();
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/buddy"));
});

test("keeps what was written when a hint was sent meanwhile", async () => {
  vi.mocked(saveHints).mockResolvedValueOnce("มีข้อที่ส่งถึงคู่ไป");
  const { rerender } = render(<HintsForm hints={hints} />);
  for (const [label, value] of [
    [/ของที่ติดตัวเราตลอด/, "หมวก"],
    [/เรื่องที่เพื่อนชอบแซวเรา/, "หลับในรถ"],
  ] as const)
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  save();
  await screen.findByText(/มีข้อที่ส่งถึงคู่ไป/);
  expect(router.refresh).toHaveBeenCalled();

  rerender(
    <HintsForm
      hints={hints.map((hint) =>
        hint.number === 2 ? { ...hint, sent: true } : hint,
      )}
    />,
  );
  save();
  await screen.findByText("บันทึกแล้ว");
  expect(saveHints).toHaveBeenLastCalledWith(["ห้องสมุด", "ร่ม", "หลับในรถ", ""]);
});
