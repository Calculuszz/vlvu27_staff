import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { answerDataQuestion } from "./actions";
import { QuestionList } from "./list";

vi.mock("./actions", () => ({ answerDataQuestion: vi.fn() }));

const waiting = {
  id: "00000000-0000-4000-8000-000000000001",
  question: "ลบเมื่อไร",
  asked: "11 ม.ค.",
  week: "11 ม.ค. – 17 ม.ค.",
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

test("groups the questions by week and points to the one waiting longest", () => {
  render(
    <QuestionList
      items={[
        { ...waiting, id: "a", week: "4 ม.ค. – 10 ม.ค.", answer: "ใช่" },
        { ...waiting, id: "b" },
        { ...waiting, id: "c" },
      ]}
    />,
  );
  const weeks = screen.getAllByRole("region");
  expect(
    weeks.map((week) => within(week).getAllByRole("listitem").length),
  ).toEqual([1, 2]);
  expect(weeks[0]).toHaveTextContent("สัปดาห์ 4 ม.ค. – 10 ม.ค.ตอบครบแล้ว");
  expect(weeks[1]).toHaveTextContent("รอคำตอบ 2 ข้อ");
  expect(screen.getByRole("link", { name: /รอคำตอบนานที่สุด/ })).toHaveAttribute(
    "href",
    "#b",
  );
});
