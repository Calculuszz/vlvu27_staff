import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { PartnerProfile } from "@/lib/partner/schema";
import { RevealDoor } from "./door";
import { Tickets } from "./tickets";

const refresh = vi.fn();
const router = { refresh };
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => router,
}));

const secret: PartnerProfile = {
  pair_id: "00000000-0000-4000-8000-000000000001",
  my_role: "budder",
  state: "ready",
  alias: "เจ้าหญิงเทปยืด",
  hint: null,
  favorite_foods: null,
  photo: null,
  department: null,
  faculty: null,
  year: null,
  major: null,
  nickname: null,
  full_name: null,
  expectation: null,
  birthday: null,
  locked: ["nickname", "full_name"],
  reveal_at: "2027-02-14T18:00:00+07:00",
};
const known: PartnerProfile = {
  ...secret,
  nickname: "ต้นข้าว",
  full_name: "ชื่อ จริง",
  department: "Workshop",
  locked: [],
};
const second = {
  pair_id: "00000000-0000-4000-8000-000000000002",
  my_role: "buddy",
  alias: "มนุษย์น้ำแข็งใส",
} as const;
const account = "someone";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime("2027-02-02T10:35:24+07:00");
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  refresh.mockClear();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const heading = () => screen.getByRole("heading").textContent;

test("counts down to the day, and there is nothing to tear yet", () => {
  render(
    <Tickets tickets={[secret, { ...secret, ...second }]} account={account} />,
  );
  expect(screen.getByText("เปิด 14 ก.พ. 18.00 น.")).toBeVisible();
  expect(heading()).toBe("เจ้าหญิงเทปยืด คือใคร");
  expect(screen.getByText("อีก 12")).toBeInTheDocument();
  expect(screen.getByRole("timer")).toHaveTextContent("ชั่วโมง07นาที24วินาที36");
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole("timer")).toHaveTextContent("วินาที35");
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText(/คุณมีตั๋วสองใบ/)).toBeVisible();
});

test("without a day it says who decides", () => {
  render(
    <Tickets tickets={[{ ...secret, reveal_at: null }]} account={account} />,
  );
  expect(heading()).toBe("รอ HR บอกวันเฉลย");
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.queryByText(/ตั๋วสองใบ/)).toBeNull();
});

test("when the time comes it asks the server, and only that opens the ticket", () => {
  vi.setSystemTime("2027-02-14T17:59:58+07:00");
  const { rerender } = render(<Tickets tickets={[secret]} account={account} />);
  act(() => vi.advanceTimersByTime(1000));
  expect(refresh).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByText(/กำลังเปิดตั๋ว/)).toBeVisible();
  act(() => vi.advanceTimersByTime(5000));
  expect(refresh).toHaveBeenCalled();
  expect(screen.queryByRole("button")).toBeNull();
  rerender(<Tickets tickets={[known]} account={account} />);
  expect(button("ฉีกตั๋ว")).toBeVisible();
  expect(button("ลากเพื่อฉีก")).toBeVisible();
});

test("the name comes after tearing, then the other ticket", () => {
  render(
    <Tickets
      tickets={[known, { ...known, ...second, nickname: "ภูผา" }]}
      account={account}
    />,
  );
  expect(document.body).not.toHaveTextContent(/ต้นข้าว|ชื่อ จริง|ภูผา/);
  fireEvent.click(button("ฉีกตั๋ว"));
  expect(heading()).toBe("ต้นข้าว");
  expect(screen.getByRole("heading")).toHaveFocus();
  expect(screen.getByText("Workshop")).toBeVisible();
  expect(document.body).not.toHaveTextContent("ภูผา");
  fireEvent.click(button("ฉีกใบ Budder"));
  expect(heading()).toBe("มนุษย์น้ำแข็งใส");
  fireEvent.click(button("ลากเพื่อฉีก"));
  expect(heading()).toBe("ภูผา");
  expect(screen.getByRole("link", { name: "เขียนจดหมาย" })).toHaveAttribute(
    "href",
    `/buddy/messages/letters/new?chat=${second.pair_id}`,
  );
  fireEvent.click(button("ดูตั๋ว Buddy อีกครั้ง"));
  expect(heading()).toBe("ต้นข้าว");
});

test("a torn ticket stays open for this account only", () => {
  const { unmount } = render(<Tickets tickets={[known]} account={account} />);
  fireEvent.click(button("ฉีกตั๋ว"));
  unmount();
  const again = render(<Tickets tickets={[known]} account={account} />);
  expect(heading()).toBe("ต้นข้าว");
  again.unmount();
  render(<Tickets tickets={[known]} account="someone else" />);
  expect(heading()).toBe("เจ้าหญิงเทปยืด");
});

test("the nickname of someone without an alias is not given away", () => {
  render(<Tickets tickets={[{ ...known, alias: null }]} account={account} />);
  expect(document.body).not.toHaveTextContent("ต้นข้าว");
});

test("the way in says how long it takes, and what to do after", () => {
  const door = (partner: PartnerProfile) => {
    document.body.innerHTML = "";
    render(<RevealDoor partners={[partner]} account={account} />);
    return screen.queryByRole("link")?.textContent;
  };
  expect(door(secret)).toContain("เฉลยคู่ใน 12 วัน");
  expect(door({ ...secret, reveal_at: null })).toContain("รอ HR บอกวันเฉลย");
  expect(door(known)).toContain("ฉีกตั๋วได้แล้ว");
  localStorage.setItem(`vlvu27-torn-${account}`, known.pair_id);
  expect(door(known)).toContain("เจอตัวจริงแล้ว");
  expect(door({ ...secret, state: "left" })).toBeUndefined();
});
