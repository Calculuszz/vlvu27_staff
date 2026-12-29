import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { answersToSend } from "@/lib/surveys/answers";
import type { Question } from "@/lib/surveys/schema";
import { submitMoodCheck } from "./actions";
import { MoodCheckForm } from "./form";

vi.mock("./actions", () => ({ submitMoodCheck: vi.fn() }));

const questions: Question[] = [
  {
    id: "mood",
    type: "image",
    prompt: "วันนี้แบตเหลือเท่าไร",
    required: true,
    options: [
      { id: "low", label: "แบตหมด", image: "battery-1" },
      { id: "high", label: "เต็มเปี่ยม", image: "battery-5" },
    ],
  },
  {
    id: "why",
    type: "choice",
    prompt: "อะไรใช้แบตไปมากที่สุด",
    required: true,
    multiple: true,
    options: [
      { id: "work", label: "งาน" },
      { id: "study", label: "เรียน" },
      { id: "other", label: "อื่น ๆ" },
    ],
  },
  { id: "text", type: "text", prompt: "อยากบอกอะไรไหม", required: false },
];

function show() {
  render(
    <MoodCheckForm
      id="round"
      questions={questions}
      closes="วันศุกร์ที่ 8 ม.ค. 18.00 น."
      nextOpens="18 ม.ค."
    />,
  );
}
const choose = (role: "radio" | "checkbox", name: string) =>
  fireEvent.click(screen.getByRole(role, { name }));
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

function answerTo(mood: string) {
  choose("radio", mood);
  press("ข้อต่อไป");
  choose("checkbox", "งาน");
  choose("checkbox", "เรียน");
  choose("checkbox", "งาน");
  press("ข้อต่อไป");
}

beforeEach(() => vi.mocked(submitMoodCheck).mockReset());
afterEach(() => vi.useRealTimers());

const wait = (seconds: number) =>
  act(() => vi.advanceTimersByTime(seconds * 1000));

test("asks people to hurry for 4 seconds after 30, and still takes the answer", () => {
  vi.useFakeTimers();
  show();
  expect(screen.getByRole("timer")).toHaveTextContent("30 วินาที");
  wait(29);
  expect(screen.getByRole("timer")).toHaveTextContent("1 วินาที");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  wait(1);
  expect(screen.getByRole("status")).toHaveTextContent("เกิน 30 วินาทีแล้ว");
  wait(3);
  expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  wait(1);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  wait(60);
  expect(screen.getByRole("timer")).toHaveTextContent("0 วินาที");
  expect(screen.getByText(/ข้อ 1 จาก 3/)).toBeInTheDocument();

  // The next question starts again.
  choose("radio", "แบตหมด");
  press("ข้อต่อไป");
  expect(screen.getByText(/ข้อ 2 จาก 3/)).toBeInTheDocument();
  expect(screen.getByRole("timer")).toHaveTextContent("30 วินาที");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(submitMoodCheck).not.toHaveBeenCalled();
});

test("sends the answers, leaving out what was skipped", async () => {
  show();
  expect(screen.getByText("ปิดรับวันศุกร์ที่ 8 ม.ค. 18.00 น.")).toBeInTheDocument();
  answerTo("เต็มเปี่ยม");
  const notice = screen.getByRole("region", { name: "ก่อนส่ง" });
  expect(notice).toHaveTextContent(/ฝ่ายของคุณ/);
  expect(notice).toHaveTextContent(/อาจเดาได้/);
  press("ส่งคำตอบ");

  // The focus moves just after the heading appears.
  const heading = await screen.findByText(/ขอบคุณที่เช็กอิน/);
  await waitFor(() => expect(heading).toHaveFocus());
  expect(screen.getByText(/รอบหน้าเปิด 18 ม.ค./)).toBeInTheDocument();
  expect(submitMoodCheck).toHaveBeenCalledWith("round", {
    mood: "high",
    why: ["study"],
  });
});

test("offers the hotline after an empty battery", async () => {
  show();
  answerTo("แบตหมด");
  press("ส่งคำตอบ");
  expect(await screen.findByRole("link", { name: /1323/ })).toHaveAttribute(
    "href",
    "tel:1323",
  );
  // Nothing in the address may say where the person came from.
  expect(screen.getByRole("link", { name: /ติดต่อกลับ/ })).toHaveAttribute(
    "href",
    "/care/support",
  );
});

test("asks for a required answer and keeps answers when going back", () => {
  show();
  press("ข้อต่อไป");
  expect(screen.getByRole("alert")).toHaveTextContent("เลือกคำตอบก่อน");
  choose("radio", "แบตหมด");
  press("ข้อต่อไป");
  press("ข้อก่อนหน้า");
  expect(screen.getByRole("radio", { name: "แบตหมด" })).toBeChecked();
});

test("keeps the answers when sending fails", async () => {
  vi.mocked(submitMoodCheck).mockRejectedValueOnce(new Error("offline"));
  show();
  answerTo("แบตหมด");
  press("ส่งคำตอบ");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("เชื่อมต่อไม่ได้"),
  );
  // The button is ready again just after the error appears.
  fireEvent.click(await screen.findByRole("button", { name: "ส่งคำตอบ" }));
  await waitFor(() => expect(submitMoodCheck).toHaveBeenCalledTimes(2));
});

test("lets people type what อื่น ๆ means", async () => {
  show();
  choose("radio", "เต็มเปี่ยม");
  press("ข้อต่อไป");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  choose("checkbox", "อื่น ๆ");
  fireEvent.change(screen.getByRole("textbox", { name: /เรื่องอะไร/ }), {
    target: { value: "ย้ายหอ" },
  });
  press("ข้อต่อไป");
  press("ส่งคำตอบ");
  await waitFor(() =>
    expect(submitMoodCheck).toHaveBeenLastCalledWith("round", {
      mood: "high",
      why: ["other"],
      "why:other": "ย้ายหอ",
    }),
  );
});

test("drops the typed text when อื่น ๆ is no longer picked", () => {
  const answers = { why: ["work"], "why:other": "ย้ายหอ" };
  expect(answersToSend(questions, answers)).toEqual({ why: ["work"] });
});
