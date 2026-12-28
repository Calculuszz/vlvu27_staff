import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Person } from "@/lib/thanks/schema";
import { redrawPicture } from "@/lib/thanks/picture";
import { sendThanks, takeBackUnnamedThanks } from "../actions";
import { SentThanks } from "../sent/list";
import { ThanksForm } from "./form";

vi.mock("../actions", () => ({
  sendThanks: vi.fn(),
  takeBackUnnamedThanks: vi.fn(),
}));
// jsdom cannot draw.
vi.mock("@/lib/thanks/picture", () => ({ redrawPicture: vi.fn() }));

const pass = "00000000-0000-4000-8000-000000000000";
const people: Person[] = ["ต้นข้าว", "ข้าวฟ่าง", "บีม"].map((name, index) => ({
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  name,
  department: "Workshop",
  is_me: false,
}));
const show = (myName?: string) =>
  render(
    <ThanksForm account="me" pass={pass} myName={myName} people={people} />,
  );
const search = (value: string) =>
  fireEvent.change(screen.getByLabelText("ถึงใคร"), { target: { value } });
const write = (value: string) =>
  fireEvent.change(screen.getByLabelText("ข้อความ"), { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.mocked(sendThanks).mockReset();
  localStorage.clear();
});

test("sends a signed message to the chosen person", async () => {
  show("มะปราง");
  search("บี");
  press(/บีม/);
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  const heading = await screen.findByRole("heading", {
    name: "ส่งถึง บีม แล้ว",
  });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(sendThanks).toHaveBeenCalledWith({
    pass,
    id: expect.any(String),
    key: expect.any(String),
    to: people[2]!.id,
    message: "ขอบคุณนะ",
    signed: true,
  });
  // The server knows who sent this one.
  expect(localStorage).toHaveLength(0);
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
  expect(screen.getByText(/พิมพ์ข้อความ หรือแนบ/)).toBeInTheDocument();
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

test("sends a picture and a cleaned song link without words", async () => {
  vi.mocked(redrawPicture).mockResolvedValue("/9j/");
  show("มะปราง");
  search("บีม");
  press(/บีม/);
  fireEvent.change(screen.getByLabelText("แนบรูป"), {
    target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
  });
  expect(await screen.findByAltText("รูปที่เลือก")).toBeInTheDocument();
  const song = screen.getByLabelText("แนบเพลง");
  fireEvent.change(song, { target: { value: "https://example.com" } });
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/ใช้ลิงก์เต็มของเพลง/)).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
  fireEvent.change(song, {
    target: { value: "https://youtu.be/abcdefghi-_?si=me" },
  });
  press("ส่งคำขอบคุณ");
  await screen.findByRole("heading", { name: "ส่งถึง บีม แล้ว" });
  expect(vi.mocked(sendThanks).mock.calls[0]![0]).toMatchObject({
    message: "",
    picture: "/9j/",
    song: "https://www.youtube.com/watch?v=abcdefghi-_",
  });
});

test("only this browser can take back a message without a name", async () => {
  const { unmount } = show();
  search("บีม");
  press(/บีม/);
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  await screen.findByText(/จากเบราว์เซอร์นี้เท่านั้น/);
  const { id, key } = vi.mocked(sendThanks).mock.calls[0]![0];
  unmount();

  const other = render(<SentThanks account="someone else" signed={[]} />);
  expect(screen.queryByText("ขอบคุณนะ")).not.toBeInTheDocument();
  other.unmount();

  render(<SentThanks account="me" signed={[]} />);
  expect(screen.getByText("ขอบคุณนะ")).toBeInTheDocument();
  press("ดึงกลับ ข้อความถึง บีม");
  expect(takeBackUnnamedThanks).not.toHaveBeenCalled();
  press("ดึงกลับเลย");
  expect(await screen.findByText("ดึงข้อความกลับแล้ว")).toBeInTheDocument();
  expect(takeBackUnnamedThanks).toHaveBeenCalledWith({ id, key });
  expect(screen.queryByText("ขอบคุณนะ")).not.toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
});

test("offers no signature to someone without a name in the list", () => {
  show();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  expect(screen.getByRole("radio", { name: "ไม่ระบุชื่อ" })).toBeChecked();
});
