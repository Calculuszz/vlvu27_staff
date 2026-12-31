import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { listMessages } from "@/lib/messages/list";
import { forgetOutboxes } from "@/lib/messages/outbox";
import type { Chat as ChatInfo, Message } from "@/lib/messages/schema";
import { reportMessage, sendMessage } from "./actions";
import { Chat } from "./chat";
import { closedChat } from "./texts";

const refreshPage = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/buddy/messages",
  useRouter: () => ({ refresh: refreshPage, push: vi.fn() }),
}));
vi.mock("./actions", () => ({ sendMessage: vi.fn(), reportMessage: vi.fn() }));
vi.mock("@/lib/messages/list", () => ({ PAGE: 30, listMessages: vi.fn() }));
let signal: () => void;
/** What the partner says while they write, and what the visitor says. */
let partnerTypes: () => void;
const said = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    realtime: { setAuth: () => Promise.resolve() },
    channel: (topic: string) => ({
      on: (_type: string, _filter: object, heard: () => void) => {
        if (topic === `typing:${chat.id}`) partnerTypes = heard;
        else signal = heard;
      },
      send: said,
      subscribe: (tell: (status: string) => void) => tell("SUBSCRIBED"),
    }),
    removeChannel: vi.fn(),
  }),
}));

const chat: ChatInfo = {
  id: "00000000-0000-4000-8000-000000000001",
  my_role: "buddy",
  partner_alias: "Mango",
  state: "open",
};
const message = (n: number, more: Partial<Message> = {}): Message => ({
  id: `10000000-0000-4000-8000-00000000000${n}`,
  body: `message ${n}`,
  sent_at: `2026-12-29T04:4${n}:00+00:00`,
  is_mine: false,
  status: "shown",
  clip_id: null,
  clip_caption: null,
  ...more,
});

/** What the database has. */
let stored: Message[];
const box = () => screen.getByRole("textbox");
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const open = (info = chat, initial = stored) =>
  render(<Chat chat={info} chats={[info]} initial={initial} today="29 ธ.ค." />);

function write(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  press("ส่ง");
}

beforeEach(() => {
  forgetOutboxes();
  refreshPage.mockReset();
  said.mockReset();
  stored = [message(1)];
  vi.mocked(reportMessage).mockReset();
  vi.mocked(listMessages).mockReset();
  vi.mocked(listMessages).mockImplementation(() => Promise.resolve(stored));
  vi.mocked(sendMessage).mockReset();
  vi.mocked(sendMessage).mockImplementation(({ id, body }) => {
    if (!stored.some((item) => item.id === id))
      stored = [...stored, message(9, { id, body, is_mine: true })];
    return Promise.resolve(undefined);
  });
  // jsdom has none of these.
  Element.prototype.scrollTo = vi.fn();
  window.matchMedia = vi.fn().mockReturnValue({ matches: true });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

test("a message that failed is sent again with the same ID", async () => {
  vi.mocked(sendMessage).mockRejectedValueOnce(new Error("offline"));
  open();
  write("hello");
  expect(box()).toHaveValue("");
  expect(await screen.findByText("ยังไม่ได้ส่ง")).toBeInTheDocument();

  press("แตะเพื่อส่งอีกครั้ง");
  await waitFor(() =>
    expect(screen.queryByText("ยังไม่ได้ส่ง")).not.toBeInTheDocument(),
  );
  const ids = vi.mocked(sendMessage).mock.calls.map(([{ id }]) => id);
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
  await waitFor(() => expect(screen.getAllByText("hello")).toHaveLength(1));
});

test("a message whose answer was lost is not shown twice", async () => {
  vi.mocked(sendMessage).mockRejectedValueOnce(new Error("offline"));
  open();
  write("hello");
  await screen.findByText("ยังไม่ได้ส่ง");
  const { id } = vi.mocked(sendMessage).mock.calls[0]![0];
  stored = [...stored, message(9, { id, body: "hello", is_mine: true })];
  act(() => signal());
  await waitFor(() =>
    expect(screen.queryByText("ยังไม่ได้ส่ง")).not.toBeInTheDocument(),
  );
  expect(screen.getAllByText("hello")).toHaveLength(1);
  expect(sessionStorage).toHaveLength(0);
});

test("a message that came back before its answer was lost is not kept", async () => {
  let lose = () => {};
  vi.mocked(sendMessage).mockImplementationOnce(({ id, body }) => {
    stored = [...stored, message(9, { id, body, is_mine: true })];
    return new Promise((_, reject) => {
      lose = () => reject(new Error("offline"));
    });
  });
  open();
  write("hello");
  act(() => signal());
  await screen.findByText("11.49 น.");
  await act(async () => lose());
  expect(screen.queryByText("ยังไม่ได้ส่ง")).not.toBeInTheDocument();
  expect(sessionStorage).toHaveLength(0);
});

test("what was not sent and the draft survive a reload, not signing out", async () => {
  vi.mocked(sendMessage).mockRejectedValue(new Error("offline"));
  open();
  write("hello");
  await screen.findByText("ยังไม่ได้ส่ง");
  fireEvent.change(box(), { target: { value: "half a thou" } });
  const saved = Object.values(sessionStorage).join();
  expect(saved).toContain("hello");
  expect(saved).toContain("half a thou");
  act(() => forgetOutboxes());
  expect(sessionStorage).toHaveLength(0);
  expect(box()).toHaveValue("");
});

test("Enter sends, but not while a word is being picked or on a phone", () => {
  open();
  fireEvent.change(box(), { target: { value: "hello" } });
  const picking = createEvent.keyDown(box(), {
    key: "Enter",
    isComposing: true,
  });
  fireEvent(box(), picking);
  fireEvent.keyDown(box(), { key: "Enter", shiftKey: true });
  vi.mocked(window.matchMedia).mockReturnValue({
    matches: false,
  } as MediaQueryList);
  fireEvent.keyDown(box(), { key: "Enter" });
  expect(sendMessage).not.toHaveBeenCalled();
  vi.mocked(window.matchMedia).mockReturnValue({
    matches: true,
  } as MediaQueryList);
  fireEvent.keyDown(box(), { key: "Enter" });
  expect(sendMessage).toHaveBeenCalledOnce();
});

test("a signal brings the new message, in the name of the alias", async () => {
  open();
  stored = [...stored, message(2)];
  act(() => signal());
  expect((await screen.findAllByText(/message 2/)).length).toBeGreaterThan(0);
  expect(screen.getByText("Mango 11.42 น.")).toBeInTheDocument();
});

test("a question only fills the box", () => {
  open();
  press("ชอบกินอะไร");
  expect(box()).toHaveValue("ชอบกินอะไร");
  expect(sendMessage).not.toHaveBeenCalled();
});

test("only a received message can be reported, with a reason", async () => {
  stored = [message(1), message(2, { is_mine: true })];
  open();
  press("รายงานข้อความ");
  expect(
    screen.getAllByRole("button", { name: /^รายงานข้อความ message/ }),
  ).toHaveLength(1);
  press("รายงานข้อความ message 1");
  expect(screen.getByText(/คู่ของคุณจะไม่รู้ว่าคุณรายงาน/)).toBeInTheDocument();
  press("ส่งรายงาน");
  expect(screen.getByText("เลือกเหตุผลก่อนส่งรายงาน")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  fireEvent.change(screen.getByLabelText(/เล่าให้ฟังได้/), {
    target: { value: "it hurt" },
  });
  stored = [message(1, { body: null, status: "reported" }), stored[1]!];
  press("ส่งรายงาน");
  expect(await screen.findByText(/คุณรายงานข้อความนี้แล้ว/)).toBeInTheDocument();
  expect(reportMessage).toHaveBeenCalledWith({
    id: message(1).id,
    reason: "other",
    details: "it hurt",
  });
  expect(screen.getByRole("link", { name: /ขอคุยกับ HR/ })).toHaveAttribute(
    "href",
    "/care/support",
  );
});

test("an old message is hidden as soon as it was reported", async () => {
  // More came after it than the page asks for again.
  open(chat, [message(1), message(2)]);
  stored = [message(2)];
  press("รายงานข้อความ");
  press("รายงานข้อความ message 1");
  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  press("ส่งรายงาน");
  expect(await screen.findByText(/คุณรายงานข้อความนี้แล้ว/)).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByText("message 1")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("message 2")).toBeInTheDocument();
});

test("a message stays when the report was refused", async () => {
  vi.mocked(reportMessage).mockResolvedValue("ส่งไม่สำเร็จ");
  open();
  press("รายงานข้อความ");
  press("รายงานข้อความ message 1");
  fireEvent.click(screen.getByRole("radio", { name: "เรื่องอื่น" }));
  press("ส่งรายงาน");
  expect(await screen.findByText("ส่งไม่สำเร็จ")).toBeInTheDocument();
  expect(screen.queryByText(/คุณรายงานข้อความนี้แล้ว/)).not.toBeInTheDocument();
});

test("a clip is a card that leads to it, without a player", () => {
  const clip_id = "20000000-0000-4000-8000-000000000001";
  open(chat, [
    message(1, { body: "", clip_id, clip_caption: "ตลกมาก" }),
    message(2, { body: "ดูนี่", clip_id, is_mine: true }),
  ]);
  expect(screen.getAllByRole("link", { name: /ตลกมาก/ })).toHaveLength(1);
  expect(screen.getByRole("link", { name: /ตลกมาก/ })).toHaveAttribute(
    "href",
    `/buddy/tok?clip=${clip_id}&chat=${chat.id}`,
  );
  // Hidden since. What was written next to it stays.
  expect(screen.getByText("คลิปนี้ดูไม่ได้แล้ว")).toBeInTheDocument();
  expect(screen.getByText("ดูนี่")).toBeInTheDocument();
  expect(document.querySelector("iframe")).toBeNull();
  press("รายงานข้อความ");
  press("รายงานข้อความ คลิป ตลกมาก");
  expect(screen.getByRole("dialog")).toHaveTextContent("คลิป ตลกมาก");
});

test("an ended pair can be read but not written to", () => {
  open({ ...chat, state: "ended" });
  expect(screen.getByText("message 1")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByText(/คู่นี้จบแล้ว/)).toBeInTheDocument();
});

test("the page asks again when the pair ended in the meantime", async () => {
  vi.mocked(sendMessage).mockResolvedValue(closedChat);
  open();
  write("hello");
  await waitFor(() => expect(refreshPage).toHaveBeenCalled());
});

const hold = (text: string, how = {}) =>
  fireEvent.pointerDown(screen.getByText(text), {
    pointerType: "touch",
    isPrimary: true,
    ...how,
  });

test("a held message can be copied or reported", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  vi.useFakeTimers();
  try {
    open();
    hold("message 1");
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/message 1/);
    // Lifting the finger is not a tap next to it.
    fireEvent.click(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    press("คัดลอก");
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(writeText).toHaveBeenCalledWith("message 1");
    expect(
      screen.getByRole("button", { name: "คัดลอกแล้ว" }),
    ).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.queryByRole("dialog")).toBeNull();

    hold("message 1");
    act(() => vi.advanceTimersByTime(500));
    // The other one is in the bar, which cannot be pressed behind a dialog.
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "รายงานข้อความ",
      }),
    );
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByRole("dialog")).toHaveTextContent("รายงานข้อความนี้");
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

test("scrolling is not holding, and one's own message is only copied", () => {
  vi.useFakeTimers();
  try {
    open(chat, [message(1, { is_mine: true })]);
    hold("message 1");
    fireEvent.pointerCancel(screen.getByText("message 1"));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.contextMenu(screen.getByText("message 1"));
    const menu = screen.getByRole("dialog");
    expect(menu).toHaveTextContent("คัดลอก");
    expect(menu).not.toHaveTextContent("รายงาน");
  } finally {
    vi.useRealTimers();
  }
});

test("the partner hears that someone is writing, but not what", async () => {
  open();
  await act(async () => {});
  fireEvent.change(box(), { target: { value: "h" } });
  fireEvent.change(box(), { target: { value: "hi" } });
  expect(said).toHaveBeenCalledExactlyOnceWith({
    type: "broadcast",
    event: "typing",
    payload: {},
  });
});

test("three dots show that the partner is writing, until it stops", async () => {
  vi.useFakeTimers();
  try {
    open();
    await act(async () => {});
    expect(screen.queryAllByText("Mango กำลังพิมพ์")).toHaveLength(0);
    act(() => partnerTypes());
    expect(screen.getAllByText("Mango กำลังพิมพ์")).not.toHaveLength(0);
    act(() => vi.advanceTimersByTime(5_000));
    expect(screen.queryAllByText("Mango กำลังพิมพ์")).toHaveLength(0);
  } finally {
    vi.useRealTimers();
  }
});

test("the dots go when the message is there", async () => {
  open();
  await act(async () => {});
  act(() => partnerTypes());
  stored = [message(1), message(2)];
  act(() => signal());
  await screen.findByText("message 2");
  expect(screen.queryAllByText("Mango กำลังพิมพ์")).toHaveLength(0);
});

test("nobody is told about a chat that has ended", async () => {
  open({ ...chat, state: "ended" });
  await act(async () => {});
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(said).not.toHaveBeenCalled();
});
