import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Clip } from "@/lib/clips/schema";
import type { Chat } from "@/lib/messages/schema";
import { sendMessage } from "../messages/actions";
import { reportGone } from "./actions";
import { Clips } from "./clips";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./actions", () => ({ reportGone: vi.fn() }));
vi.mock("../messages/actions", () => ({ sendMessage: vi.fn() }));

const clips: Clip[] = ["One", "Two", "Three"].map((caption, n) => ({
  id: `20000000-0000-4000-8000-00000000000${n + 1}`,
  video: `700000000000000000${n + 1}`,
  caption,
}));
const chat: Chat = {
  id: "00000000-0000-4000-8000-000000000001",
  my_role: "buddy",
  partner_alias: "Mango",
  state: "open",
};
const other: Chat = {
  ...chat,
  id: "00000000-0000-4000-8000-000000000002",
  my_role: "budder",
  partner_alias: "Papaya",
};

const player = () => document.querySelector("iframe")!;
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
/** What the player tells the page. */
const say = (
  type: string,
  value?: unknown,
  origin = "https://www.tiktok.com",
) =>
  act(async () => {
    window.dispatchEvent(
      new MessageEvent("message", {
        origin,
        source: player().contentWindow,
        data: { "x-tiktok-player": true, type, value },
      }),
    );
  });
const show = (props: Partial<React.ComponentProps<typeof Clips>> = {}) =>
  render(<Clips clips={clips} chats={[chat]} {...props} />);

beforeEach(() => {
  push.mockReset();
  vi.mocked(reportGone).mockReset().mockResolvedValue(true);
  vi.mocked(sendMessage).mockReset().mockResolvedValue(undefined);
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(() => vi.useRealTimers());

test("loads only the player of the clip on the screen, and goes round", () => {
  show();
  for (const caption of ["One", "Two", "Three", "One"]) {
    expect(document.querySelectorAll("iframe")).toHaveLength(1);
    expect(screen.getByRole("heading")).toHaveTextContent(caption);
    const { video } = clips.find((clip) => clip.caption === caption)!;
    expect(player().src).toContain(`https://www.tiktok.com/player/v1/${video}`);
    expect(player().src).not.toContain("autoplay");
    press("คลิปถัดไป");
  }
});

test("a finger that moves sideways turns the page, not one that scrolls", () => {
  show();
  const swipe = (x: number, y: number) => {
    const text = screen.getByText(/^คลิปที่/);
    fireEvent.touchStart(text, { touches: [{ clientX: 200, clientY: 200 }] });
    fireEvent.touchEnd(text, {
      changedTouches: [{ clientX: 200 + x, clientY: 200 + y }],
    });
  };
  swipe(-60, 200);
  expect(screen.getByText("คลิปที่ 1 จาก 3")).toBeVisible();
  swipe(-80, 10);
  expect(screen.getByText("คลิปที่ 2 จาก 3")).toBeVisible();
  swipe(80, 10);
  swipe(80, 10);
  expect(screen.getByText("คลิปที่ 3 จาก 3")).toBeVisible();
});

test("a video that is gone says so, tells the team and leads on", async () => {
  show();
  await say("onPlayerError", { errorCode: 1001, errorType: "INVALID_VIDEO" });
  expect(screen.getByRole("alert")).toHaveTextContent("คลิปนี้เปิดไม่ได้");
  expect(screen.getByText(/ระบบแจ้งทีม/)).toBeVisible();
  expect(reportGone).toHaveBeenCalledExactlyOnceWith(clips[0]!.id);
  expect(screen.queryByRole("button", { name: "ส่งเข้าแชทของเรา" })).toBeNull();
  press("ดูคลิปถัดไป");
  expect(player().src).toContain(clips[1]!.video);
});

test("does not say that the team knows when it does not", async () => {
  vi.mocked(reportGone).mockRejectedValue(new Error("offline"));
  show();
  await say("onPlayerError", { errorCode: 1001 });
  expect(screen.getByText(/เจ้าของอาจลบ/)).toBeVisible();
  expect(screen.queryByText(/ระบบแจ้งทีม/)).toBeNull();
});

test("a player that says nothing for ten seconds counts as broken", async () => {
  vi.useFakeTimers();
  show();
  await act(() => vi.advanceTimersByTimeAsync(9_900));
  expect(screen.queryByRole("alert")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(screen.getByRole("alert")).toBeVisible();
  // Perhaps it was only slow, so nobody has to look at the clip.
  expect(reportGone).not.toHaveBeenCalled();
  press("ลองเปิดอีกครั้ง");
  await say("onPlayerReady");
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("only believes the player", async () => {
  show();
  await say("onPlayerError", { errorCode: 1001 }, "https://example.com");
  expect(screen.queryByRole("alert")).toBeNull();
  // It did not start by itself, which nobody asked for.
  await say("onPlayerError", { errorCode: 3002 });
  expect(screen.queryByRole("alert")).toBeNull();
});

test("sends the clip without words, and then opens the chat", async () => {
  show({ start: 1 });
  press("ส่งเข้าแชทของเรา");
  expect(screen.queryByRole("radio")).toBeNull();
  await act(async () => press("ส่งคลิปนี้"));
  expect(sendMessage).toHaveBeenCalledWith(
    expect.objectContaining({ chat: chat.id, clip: clips[1]!.id, body: "" }),
  );
  expect(push).toHaveBeenCalledWith(`/buddy/messages?chat=${chat.id}`);
});

test("someone with two pairs chooses, and trying again keeps the ID", async () => {
  vi.mocked(sendMessage).mockResolvedValueOnce("ส่งไม่สำเร็จ");
  show({ chats: [chat, other], chat: other.id });
  press("ส่งเข้าแชทของเรา");
  expect(screen.getByRole("radio", { name: /Papaya/ })).toBeChecked();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "ดูนี่" } });
  await act(async () => press("ส่งคลิปนี้"));
  expect(screen.getByRole("alert")).toHaveTextContent("ส่งไม่สำเร็จ");
  expect(push).not.toHaveBeenCalled();
  await act(async () => press("ส่งคลิปนี้"));
  const [first, second] = vi.mocked(sendMessage).mock.calls;
  expect(second).toEqual(first);
  expect(first![0]).toMatchObject({ chat: other.id, body: "ดูนี่" });
});

test("without an open chat there is no button to send", () => {
  show({ chats: [] });
  expect(screen.queryByRole("button", { name: "ส่งเข้าแชทของเรา" })).toBeNull();
});
