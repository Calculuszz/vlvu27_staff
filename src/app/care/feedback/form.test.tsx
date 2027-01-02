import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Activity } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { submitFeedback } from "./actions";
import { FeedbackForm } from "./form";

vi.mock("./actions", () => ({ submitFeedback: vi.fn() }));

const pass = "00000000-0000-4000-8000-000000000000";
const write = (value: string) =>
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const sentIds = () =>
  vi.mocked(submitFeedback).mock.calls.map(([input]) => input.id);

beforeEach(() => {
  vi.mocked(submitFeedback).mockReset();
  render(<FeedbackForm pass={pass} />);
});

test("says what is kept before sending", () => {
  expect(screen.getByRole("region", { name: "ก่อนส่ง" })).toHaveTextContent(
    /ไม่เก็บชื่อ อีเมล หรือเวลาส่งไว้กับข้อความ/,
  );
});

test("sends the message and its category, then says it arrived", async () => {
  write("อยากให้ประชุมเริ่มตรงเวลา");
  fireEvent.click(screen.getByRole("radio", { name: "งานและเวลา" }));
  press("หย่อนลงกล่อง");

  const heading = await screen.findByRole("heading", { name: "ถึงกล่องแล้ว" });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(submitFeedback).toHaveBeenCalledWith({
    pass,
    id: expect.any(String),
    message: "อยากให้ประชุมเริ่มตรงเวลา",
    category: "work",
  });
  // Nothing in the address may say where the person came from.
  expect(
    screen.getByRole("link", { name: "อยากให้ HR ติดต่อกลับ" }),
  ).toHaveAttribute("href", "/care/support");
});

test("sends a topic only with the other category", async () => {
  write("ขอที่จอดรถ");
  expect(screen.queryByLabelText(/หัวข้อ/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  fireEvent.change(screen.getByLabelText(/หัวข้อ/), {
    target: { value: "ที่จอดรถ" },
  });
  vi.mocked(submitFeedback).mockResolvedValueOnce("ระบบขัดข้อง");
  press("หย่อนลงกล่อง");
  const again = await screen.findByRole("button", { name: "หย่อนอีกครั้ง" });
  expect(vi.mocked(submitFeedback).mock.calls[0]?.[0].topic).toBe("ที่จอดรถ");

  fireEvent.click(screen.getByRole("radio", { name: "สถานที่" }));
  fireEvent.click(again);
  await screen.findByRole("heading", { name: "ถึงกล่องแล้ว" });
  expect(vi.mocked(submitFeedback).mock.calls[1]?.[0].topic).toBeUndefined();
});

test("asks for a message before sending", () => {
  write("  ");
  press("หย่อนลงกล่อง");
  expect(screen.getByText("พิมพ์ข้อความก่อนหย่อนลงกล่อง")).toBeInTheDocument();
  expect(submitFeedback).not.toHaveBeenCalled();
});

test("keeps the message and its ID when sending fails", async () => {
  vi.mocked(submitFeedback).mockRejectedValueOnce(new Error("offline"));
  write("ขอปลั๊กเพิ่ม");
  press("หย่อนลงกล่อง");
  const again = await screen.findByRole("button", { name: "หย่อนอีกครั้ง" });
  expect(screen.getByRole("textbox")).toHaveValue("ขอปลั๊กเพิ่ม");

  fireEvent.click(again);
  await screen.findByRole("heading", { name: "ถึงกล่องแล้ว" });
  const [first, second] = sentIds();
  expect(second).toBe(first);
});

test("treats an edited message as a new one, and can delete it", async () => {
  vi.mocked(submitFeedback).mockResolvedValue("ระบบขัดข้อง");
  write("หนึ่ง");
  press("หย่อนลงกล่อง");
  await screen.findByRole("button", { name: "หย่อนอีกครั้ง" });
  write("สอง");
  press("หย่อนอีกครั้ง");
  await waitFor(() => expect(submitFeedback).toHaveBeenCalledTimes(2));
  const [first, second] = sentIds();
  expect(second).not.toBe(first);

  // The button is there while the message is being sent, but does nothing yet.
  const remove = await screen.findByRole("button", { name: "ลบข้อความนี้" });
  await waitFor(() => expect(remove).toBeEnabled());
  fireEvent.click(remove);
  expect(screen.getByRole("textbox")).toHaveValue("");
  expect(screen.getByRole("button", { name: "หย่อนลงกล่อง" })).toBeEnabled();
});

test("lets the person write again, with nothing kept from the last message", async () => {
  write("ขอที่จอดรถ");
  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  fireEvent.change(screen.getByLabelText(/หัวข้อ/), {
    target: { value: "ที่จอดรถ" },
  });
  press("หย่อนลงกล่อง");

  for (const message of ["ขอปลั๊กเพิ่ม", "ขอน้ำดื่มเพิ่ม"]) {
    fireEvent.click(await screen.findByRole("button", { name: "เขียนอีกเรื่อง" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.getByRole("radio", { name: "เรื่องอื่น" })).not.toBeChecked();
    write(message);
    press("หย่อนลงกล่อง");
  }
  await screen.findByRole("heading", { name: "ถึงกล่องแล้ว" });

  expect(new Set(sentIds()).size).toBe(3);
  expect(vi.mocked(submitFeedback).mock.calls[2]?.[0]).toEqual({
    pass,
    id: expect.any(String),
    message: "ขอน้ำดื่มเพิ่ม",
    category: undefined,
    topic: undefined,
  });
});

test("starts a new message after leaving, but keeps one that was not sent", async () => {
  // Next.js keeps a page like this after leaving it.
  const page = (mode: "visible" | "hidden") => (
    <Activity mode={mode}>
      <FeedbackForm pass={pass} />
    </Activity>
  );
  cleanup();
  const { rerender } = render(page("visible"));
  const leaveAndReturn = () => {
    rerender(page("hidden"));
    rerender(page("visible"));
  };

  write("ขอปลั๊กเพิ่ม");
  leaveAndReturn();
  expect(screen.getByRole("textbox")).toHaveValue("ขอปลั๊กเพิ่ม");

  press("หย่อนลงกล่อง");
  await screen.findByRole("heading", { name: "ถึงกล่องแล้ว" });
  leaveAndReturn();
  expect(screen.getByRole("textbox")).toHaveValue("");
});
