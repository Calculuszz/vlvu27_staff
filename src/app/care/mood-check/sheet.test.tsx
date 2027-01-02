import { fireEvent, render, screen } from "@testing-library/react";
import { Activity } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Question } from "@/lib/surveys/schema";
import { reminderShown } from "./actions";
import { MoodCheckSheet } from "./sheet";

vi.mock("./actions", () => ({
  submitMoodCheck: vi.fn(),
  reminderShown: vi.fn(async () => {}),
}));

const questions: Question[] = [
  { id: "text", type: "text", prompt: "อยากบอกอะไรไหม", required: false },
];

/** Next.js keeps a page like this after leaving it. */
const page = (mode: "visible" | "hidden") => (
  <Activity mode={mode}>
    <MoodCheckSheet
      id="round"
      questions={questions}
      closes=""
      nextOpens={null}
    />
  </Activity>
);
const dialog = () => document.querySelector("dialog")!;

beforeEach(() => {
  vi.mocked(reminderShown).mockClear();
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

test("does not stay open over the page someone went to", () => {
  const { rerender } = render(page("visible"));
  expect(dialog().open).toBe(true);
  expect(reminderShown).toHaveBeenCalledWith("round");

  rerender(page("hidden"));
  expect(dialog().open).toBe(false);

  rerender(page("visible"));
  expect(dialog().open).toBe(true);
});

test("stays closed after someone closed it", () => {
  const { rerender } = render(page("visible"));
  fireEvent.click(screen.getByRole("button", { name: "ไว้ทีหลัง" }));
  expect(dialog().open).toBe(false);

  rerender(page("hidden"));
  rerender(page("visible"));
  expect(dialog().open).toBe(false);
});

test("stays closed after someone closed it without the button", () => {
  const { rerender } = render(page("visible"));
  // As Escape and dragging the paper away do.
  dialog().close();

  rerender(page("hidden"));
  rerender(page("visible"));
  expect(dialog().open).toBe(false);
});
