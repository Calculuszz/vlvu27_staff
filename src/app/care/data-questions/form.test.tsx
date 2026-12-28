import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { PrivacyNotice } from "../privacy";
import { askDataQuestion } from "./actions";
import { QuestionForm } from "./form";

vi.mock("./actions", () => ({ askDataQuestion: vi.fn() }));

const box = () => screen.getByRole("textbox");
const write = (value: string) => fireEvent.change(box(), { target: { value } });
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: "ส่งคำถาม" }));

beforeEach(() => vi.mocked(askDataQuestion).mockReset());

test.each(["moodCheck", "feedback", "support"] as const)(
  "the notice of %s links here without saying where from",
  (form) => {
    render(<PrivacyNotice form={form} />);
    const link = screen.getByRole("link", { name: /ติดต่อแอดมิน.*เปิดแท็บใหม่/ });
    expect(link).toHaveAttribute("href", "/care/data-questions");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  },
);

test("says what is kept, then sends the question", async () => {
  render(<QuestionForm />);
  expect(screen.getByRole("region", { name: "ก่อนส่ง" })).toHaveTextContent(
    /หน้าแอดมินไม่แสดงชื่อ/,
  );
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
  send();
  expect(screen.getByText("พิมพ์คำถามก่อนส่ง")).toBeInTheDocument();
  expect(askDataQuestion).not.toHaveBeenCalled();

  write("ลบเมื่อไร");
  send();
  expect(await screen.findByText(/ส่งถึงแอดมินแล้ว/)).toBeInTheDocument();
  expect(askDataQuestion).toHaveBeenCalledWith({
    id: expect.any(String),
    question: "ลบเมื่อไร",
  });
  expect(box()).toHaveValue("");
});

test("keeps the question and its ID when the connection drops", async () => {
  vi.mocked(askDataQuestion).mockRejectedValueOnce(new Error("offline"));
  render(<QuestionForm />);
  write("ลบเมื่อไร");
  send();
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
  expect(box()).toHaveValue("ลบเมื่อไร");
  send();
  await screen.findByText(/ส่งถึงแอดมินแล้ว/);
  const [first, second] = vi.mocked(askDataQuestion).mock.calls;
  expect(second?.[0].id).toBe(first?.[0].id);
});
