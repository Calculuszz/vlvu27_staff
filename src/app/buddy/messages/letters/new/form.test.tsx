import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { forgetDrafts } from "@/lib/letters/draft";
import { MAX_LETTER } from "@/lib/letters/schema";
import type { Chat } from "@/lib/messages/schema";
import { sendLetter } from "../actions";
import { WriteLetter } from "./form";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../actions", () => ({ sendLetter: vi.fn() }));

const chat: Chat = {
  id: "00000000-0000-4000-8000-000000000001",
  my_role: "buddy",
  partner_alias: "Mango",
  state: "open",
};
const show = (account = "me", reveal?: string) =>
  render(
    <WriteLetter
      account={account}
      alias="Papaya"
      chat={chat}
      chats={[chat]}
      reveal={reveal}
    />,
  );
const paper = () => screen.getByLabelText("จดหมายถึง Mango");
const write = (value: string) =>
  fireEvent.change(paper(), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const send = () => press("ปิดซองแล้วส่ง");
const goBack = () =>
  fireEvent.click(screen.getByRole("link", { name: "กลับไปที่จดหมายลับ" }));

beforeEach(() => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
  vi.mocked(sendLetter).mockReset();
  push.mockReset();
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

test("signs with the alias and shows that it was sent", async () => {
  show();
  write("Hello\nyou");
  send();
  const heading = await screen.findByRole("heading", { name: "ส่งแล้ว" });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(screen.getByText(/คุณส่งในชื่อ Papaya/)).toBeInTheDocument();
  expect(sendLetter).toHaveBeenCalledExactlyOnceWith({
    chat: chat.id,
    id: expect.any(String),
    body: "Hello\nyou",
    signedAs: undefined,
    showRealName: false,
  });
  expect(localStorage).toHaveLength(0);
});

test("pressing twice sends one letter", async () => {
  let finish = () => {};
  vi.mocked(sendLetter).mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve(undefined);
    }),
  );
  show();
  write("Hello");
  send();
  fireEvent.submit(paper().closest("form")!);
  expect(await screen.findByRole("button", { name: /กำลังส่ง/ })).toBeDisabled();
  finish();
  await screen.findByRole("heading", { name: "ส่งแล้ว" });
  expect(sendLetter).toHaveBeenCalledOnce();
});

test("keeps the draft a second after the last key, for this account only", () => {
  vi.useFakeTimers();
  const { unmount } = show();
  write("Half a letter");
  act(() => vi.advanceTimersByTime(900));
  expect(localStorage).toHaveLength(0);
  act(() => vi.advanceTimersByTime(200));
  expect(localStorage).toHaveLength(1);
  unmount();

  const other = show("someone else");
  expect(paper()).toHaveValue("");
  expect(screen.queryByText(/มีร่าง/)).not.toBeInTheDocument();
  other.unmount();

  show();
  expect(paper()).toHaveValue("Half a letter");
  expect(screen.getByText(/มีร่างที่เขียนค้างไว้/)).toBeInTheDocument();
});

test("signing out forgets the drafts of that account", () => {
  for (const account of ["me", "someone else"]) {
    const { unmount } = show(account);
    write(account);
    unmount();
  }
  expect(localStorage).toHaveLength(2);
  forgetDrafts("me");
  expect(localStorage).toHaveLength(1);
  show("someone else");
  expect(paper()).toHaveValue("someone else");
});

test("a letter that was not sent stays, and goes again with the same ID", async () => {
  vi.mocked(sendLetter).mockRejectedValueOnce(new Error("offline"));
  show();
  write("Hello");
  send();
  expect(await screen.findByText(/เน็ตหลุดระหว่างส่ง/)).toBeInTheDocument();
  expect(paper()).toHaveValue("Hello");
  expect(localStorage).toHaveLength(1);
  send();
  await screen.findByRole("heading", { name: "ส่งแล้ว" });
  const [first, second] = vi.mocked(sendLetter).mock.calls;
  expect(second).toEqual(first);
});

test("a changed letter gets another ID", async () => {
  vi.mocked(sendLetter).mockRejectedValueOnce(new Error("offline"));
  show();
  write("Hello");
  send();
  await screen.findByText(/เน็ตหลุดระหว่างส่ง/);
  write("Hello again");
  send();
  await screen.findByRole("heading", { name: "ส่งแล้ว" });
  const ids = vi.mocked(sendLetter).mock.calls.map(([letter]) => letter.id);
  expect(new Set(ids).size).toBe(2);
});

test("signs with a name for this letter and says at the box what is wrong", async () => {
  vi.mocked(sendLetter).mockResolvedValueOnce({ name: "ใช้ชื่อนี้ไม่ได้" });
  show();
  write("Hello");
  fireEvent.click(screen.getByRole("radio", { name: "ตั้งชื่อใหม่เฉพาะฉบับนี้" }));
  send();
  const box = screen.getByLabelText("ชื่อในฉบับนี้");
  expect(box).toHaveAccessibleDescription("พิมพ์ชื่อที่จะลงในฉบับนี้");
  expect(sendLetter).not.toHaveBeenCalled();

  fireEvent.change(box, { target: { value: "Night owl" } });
  send();
  await waitFor(() => expect(box).toHaveAccessibleDescription("ใช้ชื่อนี้ไม่ได้"));
  send();
  expect(await screen.findByText(/คุณส่งในชื่อ Night owl/)).toBeInTheDocument();
  expect(vi.mocked(sendLetter).mock.lastCall![0].signedAs).toBe("Night owl");
});

test("the real name can be ticked ahead and says when it shows", async () => {
  show("me", "14 ก.พ.");
  const box = screen.getByRole("checkbox", { name: /ชื่อจริง/ });
  expect(screen.getByText("ใช้ได้ในวันเฉลย 14 ก.พ.")).toBeInTheDocument();
  fireEvent.click(box);
  expect(screen.getByText("คู่จะเห็นชื่อจริงหลังวันเฉลยเท่านั้น")).toBeInTheDocument();
  write("Hello");
  send();
  await screen.findByRole("heading", { name: "ส่งแล้ว" });
  expect(vi.mocked(sendLetter).mock.lastCall![0].showRealName).toBe(true);
});

test("going back asks first, and keeps, continues or throws away", () => {
  show();
  write("Hello");
  goBack();
  press("กลับไปเขียน");
  expect(push).not.toHaveBeenCalled();
  expect(paper()).toHaveValue("Hello");

  goBack();
  press("เก็บไว้เขียนต่อ");
  expect(push).toHaveBeenCalledWith("/buddy/messages/letters");
  expect(localStorage).toHaveLength(1);

  goBack();
  press("ลบทิ้ง");
  expect(push).toHaveBeenCalledTimes(2);
  expect(localStorage).toHaveLength(0);
});

test("asks for a letter, and counts only near the limit", () => {
  show();
  send();
  expect(screen.getByText("เขียนจดหมายก่อนส่ง")).toBeInTheDocument();
  expect(sendLetter).not.toHaveBeenCalled();
  write("a");
  expect(screen.queryByText(/พิมพ์ได้อีก/)).not.toBeInTheDocument();
  write("a".repeat(MAX_LETTER - 12));
  expect(screen.getByText("พิมพ์ได้อีก 12 ตัวอักษร")).toBeInTheDocument();
});
