import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Letter } from "@/lib/letters/schema";
import { openLetter, reportLetter } from "../actions";
import { OpenButton } from "../open-button";
import { LetterView } from "./view";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../actions", () => ({ openLetter: vi.fn(), reportLetter: vi.fn() }));

const letter: Letter = {
  id: "00000000-0000-4000-8000-000000000001",
  pair_id: "00000000-0000-4000-8000-000000000002",
  my_role: "buddy",
  is_mine: false,
  signed_as: "Night owl",
  real_name: null,
  sent_at: "2027-01-10T05:00:00+00:00",
  is_open: true,
  status: "shown",
  body: "First line\nSecond line",
};
const show = (more: Partial<Letter> = {}, canAnswer = true) =>
  render(
    <LetterView
      letter={{ ...letter, ...more }}
      partner="Mango"
      day="วันนี้"
      canAnswer={canAnswer}
    />,
  );

beforeEach(() => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  vi.mocked(openLetter).mockReset();
  vi.mocked(reportLetter).mockReset();
  router.push.mockReset();
  router.refresh.mockReset();
});

test("nothing opens until someone presses", async () => {
  render(<OpenButton id={letter.id} />);
  expect(openLetter).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "เปิดซอง" }));
  await waitFor(() =>
    expect(router.push).toHaveBeenCalledWith(
      `/buddy/messages/letters/${letter.id}`,
    ),
  );
  expect(openLetter).toHaveBeenCalledExactlyOnceWith(letter.id);

  // It comes out of the envelope once, and pressing it ends that.
  const { unmount } = show();
  const paper = screen.getByRole("article");
  expect(paper).toHaveClass("motion-safe:animate-letter-out");
  fireEvent.pointerDown(paper);
  expect(paper).not.toHaveClass("motion-safe:animate-letter-out");
  unmount();
  show();
  expect(screen.getByRole("article")).not.toHaveClass(
    "motion-safe:animate-letter-out",
  );
});

test("an envelope that did not open says so", async () => {
  vi.mocked(openLetter).mockRejectedValueOnce(new Error("offline"));
  render(<OpenButton id={letter.id} />);
  fireEvent.click(screen.getByRole("button", { name: "เปิดซอง" }));
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
  expect(router.push).not.toHaveBeenCalled();
});

test("shows a real name only when there is one", () => {
  const { unmount } = show();
  expect(screen.getByText("จาก Night owl")).toBeInTheDocument();
  expect(screen.queryByText(/ชื่อจริง/)).not.toBeInTheDocument();
  unmount();
  show({ real_name: "Somchai" });
  expect(screen.getByText("ชื่อจริง Somchai")).toBeInTheDocument();
});

test("a pair that ended reads its letters without answering", () => {
  show({}, false);
  expect(screen.getByText(/Second line/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "เขียนตอบ" })).toBeNull();
  expect(screen.getByRole("button", { name: /รายงานจดหมาย/ })).toBeVisible();
});

test("nobody answers or reports a letter of their own", () => {
  show({ is_mine: true, is_open: null });
  expect(screen.queryByRole("link", { name: "เขียนตอบ" })).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("คุณส่งถึง Mango วันนี้")).toBeInTheDocument();
});

test("reports a letter", async () => {
  show();
  fireEvent.click(screen.getByRole("button", { name: /รายงานจดหมาย/ }));
  expect(
    screen.getByRole("heading", { name: "รายงานจดหมายนี้" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("radio")[0]!);
  fireEvent.click(screen.getByRole("button", { name: "ส่งรายงาน" }));
  await waitFor(() => expect(router.refresh).toHaveBeenCalled());
  expect(vi.mocked(reportLetter).mock.lastCall![0].id).toBe(letter.id);
});

test("a reported letter does not show what it said", () => {
  show({ status: "reported", body: null, signed_as: null });
  expect(screen.getByText(/คุณรายงานจดหมายฉบับนี้แล้ว/)).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
});
