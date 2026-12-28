import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { answerDataQuestion } from "./actions";
import { QuestionList } from "./list";

vi.mock("./actions", () => ({ answerDataQuestion: vi.fn() }));

const waiting = {
  id: "00000000-0000-4000-8000-000000000001",
  question: "ลบเมื่อไร",
  asked: "11 ม.ค.",
  answer: null,
  answered: null,
};
const write = (value: string) =>
  fireEvent.change(screen.getByLabelText("คำตอบ"), { target: { value } });
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));

beforeEach(() => vi.mocked(answerDataQuestion).mockReset());

test("sends an answer", async () => {
  render(<QuestionList items={[waiting]} />);
  send();
  expect(screen.getByText("พิมพ์คำตอบก่อนส่ง")).toBeInTheDocument();
  write("ภายใน 30 วัน");
  send();
  expect(
    await screen.findByRole("button", { name: "แก้คำตอบ" }),
  ).toBeInTheDocument();
  expect(answerDataQuestion).toHaveBeenCalledWith({
    id: waiting.id,
    answer: "ภายใน 30 วัน",
  });
});

test("keeps the answer when sending fails", async () => {
  vi.mocked(answerDataQuestion).mockRejectedValueOnce(new Error("offline"));
  render(<QuestionList items={[waiting]} />);
  write("ภายใน 30 วัน");
  send();
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
  expect(screen.getByLabelText("คำตอบ")).toHaveValue("ภายใน 30 วัน");
});

test("an answer can be corrected", () => {
  render(
    <QuestionList
      items={[{ ...waiting, answer: "ภายใน 3 วัน", answered: "12 ม.ค." }]}
    />,
  );
  expect(screen.queryByLabelText("คำตอบ")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "แก้คำตอบ" }));
  expect(screen.getByLabelText("คำตอบ")).toHaveValue("ภายใน 3 วัน");
});
