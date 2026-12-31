import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import {
  mainMission,
  missionState,
  type MyMission,
  stepsOf,
} from "@/lib/missions/mine";
import { signedOut } from "@/lib/staff/messages";
import { confirmMission, unconfirmMission } from "./actions";
import { Mission } from "./mission";

vi.mock("./actions", () => ({
  confirmMission: vi.fn(),
  unconfirmMission: vi.fn(),
}));
const router = { refresh: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const base: MyMission = {
  id: "m3",
  title: "กินข้าว",
  details: "นัดวัน\nกินข้าว",
  kind: "weekly",
  weekNo: 3,
  startsOn: "2027-01-11",
  endsOn: "2027-01-17",
  open: true,
  byMe: false,
  byPartner: false,
  done: false,
  points: 10,
  streakPoints: 5,
};
const letters = { me: "น", partner: "จ" };
const view = (more: Partial<MyMission>, chat: string | undefined = "pair") => {
  const mission = { ...base, ...more };
  return (
    <Mission
      mission={mission}
      state={missionState(mission, Boolean(chat))}
      chat={chat}
      letters={letters}
    />
  );
};
const confirmButton = () =>
  screen.queryByRole("button", { name: "ยืนยันว่าทำแล้ว" });
const both = { byMe: true, byPartner: true, done: true };

beforeEach(() => {
  vi.resetAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn();
});

test("neither has confirmed: there is a button, the last day and the points", () => {
  render(view({}));
  expect(confirmButton()).toBeEnabled();
  expect(screen.getByText(/ทำได้ถึง 17 ม.ค./)).toBeVisible();
  expect(screen.getByText(/ถึงจะได้ 15 คะแนน/)).toBeVisible();
  expect(screen.queryByText(/รออยู่/)).toBeNull();
  expect(screen.getByText("รอคุณยืนยัน")).toBeVisible();
  expect(screen.getByText("รอคู่ยืนยัน")).toBeVisible();
});

test("only the partner has: there is a button, and that they wait", () => {
  render(view({ byPartner: true }));
  expect(confirmButton()).toBeEnabled();
  expect(screen.getByText(/คู่ของคุณรออยู่/)).toBeVisible();
});

test("only the visitor has: a way to the chat, and to take it back", async () => {
  vi.mocked(unconfirmMission).mockResolvedValue("ถอนไม่ได้");
  render(view({ byMe: true }));
  expect(confirmButton()).toBeNull();
  expect(screen.getByRole("link", { name: "ทักไปชวนในแชท" })).toHaveAttribute(
    "href",
    "/buddy/messages?chat=pair",
  );
  fireEvent.click(screen.getByRole("button", { name: /ถอนการยืนยัน/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("ถอนไม่ได้");
  expect(unconfirmMission).toHaveBeenCalledWith({
    mission: "m3",
    chat: "pair",
  });
});

test("both have: the points and where they come from", () => {
  const { rerender } = render(view(both));
  expect(screen.getByText(/ภารกิจสำเร็จ ได้/)).toHaveTextContent("ได้ 15 คะแนน");
  expect(screen.getByText("ทำครบทั้งคู่ 10 และทำต่อเนื่อง 5")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
  rerender(view({ ...both, streakPoints: 0 }));
  expect(screen.getByText("ทำครบทั้งคู่")).toBeVisible();
});

test("the button locks at once, and the result is said out loud", async () => {
  let finish = () => {};
  vi.mocked(confirmMission).mockReturnValue(
    new Promise((resolve) => (finish = () => resolve(undefined))),
  );
  const { rerender } = render(view({ byPartner: true }));
  fireEvent.click(confirmButton()!);
  expect(
    await screen.findByRole("button", { name: "กำลังยืนยัน…" }),
  ).toBeDisabled();
  finish();
  await vi.waitFor(() => expect(confirmButton()).toBeEnabled());
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  rerender(view(both));
  expect(screen.getByRole("status")).toHaveTextContent("ภารกิจสำเร็จ");
});

test("a page left open past midnight says that the time is over", () => {
  const { rerender } = render(view({ byPartner: true }));
  rerender(view({ byPartner: true, open: false }));
  expect(screen.getByRole("status")).toHaveTextContent("หมดเวลาแล้ว");
  expect(screen.getByText(/ปิดเมื่อ 17 ม.ค./)).toBeVisible();
  expect(screen.getByText(/ไม่ได้ยืนยัน/)).toBeVisible();
  expect(confirmButton()).toBeNull();
  expect(screen.getByRole("link", { name: "ดูภารกิจถัดไป" })).toHaveAttribute(
    "href",
    "/buddy/missions?chat=pair&mission=next",
  );
});

test("without a pair the mission is there, but not the button", () => {
  const mission = { ...base };
  render(
    <Mission
      mission={mission}
      state={missionState(mission, false)}
      letters={{ me: "น", partner: "?" }}
    />,
  );
  expect(screen.getByText("รอจับคู่")).toBeVisible();
  expect(screen.getByRole("heading", { name: "กินข้าว" })).toBeVisible();
  expect(screen.getByText(/HR กำลังจับคู่ให้/)).toBeVisible();
  expect(confirmButton()).toBeNull();
});

test("a lost connection and a session that ended do not lose the page", async () => {
  vi.mocked(confirmMission).mockRejectedValueOnce(new Error("offline"));
  render(view({}));
  fireEvent.click(confirmButton()!);
  expect(await screen.findByRole("alert")).toHaveTextContent("ส่งไม่ได้");
  vi.mocked(confirmMission).mockResolvedValue(signedOut);
  fireEvent.click(confirmButton()!);
  expect(await screen.findByText("เข้าสู่ระบบอีกครั้ง")).toBeInTheDocument();
});

test("coming back to the page asks for what the partner did", () => {
  render(view({ byMe: true }));
  document.dispatchEvent(new Event("visibilitychange"));
  expect(router.refresh).toHaveBeenCalledOnce();
});

test("which mission is shown large", () => {
  const special = { ...base, id: "s", kind: "special" as const, weekNo: null };
  const old = { ...base, id: "m2", weekNo: 2, open: false };
  expect(mainMission([special, base, old])).toBe(base);
  expect(mainMission([special, base, old], "s")).toBe(special);
  expect(mainMission([special, base, old], "next")).toBe(base);
  expect(mainMission([special, base, old], "unknown")).toBe(base);
  // Between two weeks
  expect(mainMission([special, old])).toBe(old);
  expect(mainMission([special, old], "next")).toBeUndefined();
  expect(mainMission([special, { ...old, ...both }])).toBeUndefined();
  expect(mainMission([])).toBeUndefined();
});

test("each line of the details is a step", () => {
  expect(stepsOf("1. นัดวัน\n\n 2) กินข้าว \n10 นาทีก็พอ\n1.5 กม.")).toEqual([
    "นัดวัน",
    "กินข้าว",
    "10 นาทีก็พอ",
    "1.5 กม.",
  ]);
});

test("the sticker lands only on a mission that was finished just now", () => {
  const sticker = () => document.querySelector('img[src*="done.png"]');
  const { rerender, unmount } = render(view({ byPartner: true }));
  expect(sticker()).toBeNull();
  rerender(view(both));
  expect(sticker()).toHaveClass("motion-safe:animate-stamp");
  unmount();
  render(view(both));
  expect(sticker()).not.toHaveClass("motion-safe:animate-stamp");
});
