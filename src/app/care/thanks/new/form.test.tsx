import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Person } from "@/lib/thanks/schema";
import { sendThanks } from "../actions";
import { ThanksForm } from "./form";

vi.mock("../actions", () => ({ sendThanks: vi.fn() }));

const pass = "00000000-0000-4000-8000-000000000000";
const people: Person[] = ["ต้นข้าว", "ข้าวฟ่าง", "บีม"].map((name, index) => ({
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  name,
  department: "Workshop",
  is_me: false,
}));
const show = (myName?: string) =>
  render(<ThanksForm pass={pass} myName={myName} people={people} />);
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText("ถึงใคร"), { target: { value } });
const write = (value: string) =>
  fireEvent.change(screen.getByLabelText("ข้อความ"), { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => vi.mocked(sendThanks).mockReset());

test("sends a signed message to the chosen person", async () => {
  show("มะปราง");
  search("บี");
  press(/บีม/);
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  expect(
    await screen.findByRole("heading", { name: "ส่งถึง บีม แล้ว" }),
  ).toHaveFocus();
  expect(sendThanks).toHaveBeenCalledWith({
    pass,
    id: expect.any(String),
    to: people[2]!.id,
    message: "ขอบคุณนะ",
    signed: true,
  });
});

test("keeps the message while choosing, and suggests names that look alike", () => {
  show("มะปราง");
  write("ขอบคุณนะ");
  search("ข้าวหอม");
  expect(screen.getByText("ไม่มีชื่อนี้ในรายชื่อ Staff")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "ส่งคำขอบคุณ" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: /บีม/ })).not.toBeInTheDocument();
  press(/ข้าวฟ่าง/);
  expect(screen.getByLabelText("ข้อความ")).toHaveValue("ขอบคุณนะ");
});

test("asks for what is missing", () => {
  show("มะปราง");
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/เลือกคนรับก่อนส่ง/)).toBeInTheDocument();
  expect(screen.getByText("พิมพ์ข้อความก่อนส่ง")).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
});

test("sends the same message again with the same ID, without a name", async () => {
  vi.mocked(sendThanks).mockRejectedValueOnce(new Error("offline"));
  show("มะปราง");
  search("บีม");
  press(/บีม/);
  write("ขอบคุณนะ");
  fireEvent.click(screen.getByRole("radio", { name: "ไม่ระบุชื่อ" }));
  press("ส่งคำขอบคุณ");
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "ส่งอีกครั้ง" }));
  await screen.findByRole("heading", { name: "ส่งถึง บีม แล้ว" });
  const [first, second] = vi
    .mocked(sendThanks)
    .mock.calls.map(([input]) => input);
  expect(first).toEqual(second);
  expect(second).toMatchObject({ signed: false });
});

test("offers no signature to someone without a name in the list", () => {
  show();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  expect(screen.getByRole("radio", { name: "ไม่ระบุชื่อ" })).toBeChecked();
});
