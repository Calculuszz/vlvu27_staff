import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getAnnouncements, hasOpened } from "@/lib/announcements/data";
import type { Announcement } from "@/lib/announcements/schema";
import { LatestAnnouncement, NextEvent } from "./latest";

vi.mock("@/lib/announcements/data", () => ({
  getAnnouncements: vi.fn(),
  hasOpened: vi.fn(),
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

const event: Announcement = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "event",
  title: "ประชุมสามัญ",
  body: "",
  starts_at: "2027-01-13T10:00:00+00:00",
  previous_starts_at: null,
  place: "หอประชุม",
  previous_place: null,
  picture: null,
  changed_at: null,
  cancelled: false,
  cancel_reason: null,
  upcoming: true,
  news_at: "2027-01-10T04:00:00+00:00",
};
const news: Announcement = {
  ...event,
  id: "00000000-0000-4000-8000-000000000002",
  kind: "news",
  title: "ภารกิจสัปดาห์ใหม่มาแล้ว",
  starts_at: null,
  place: "",
  upcoming: false,
  news_at: "2027-01-10T02:00:00+00:00",
};
const given = (...items: Announcement[]) =>
  vi.mocked(getAnnouncements).mockResolvedValue(items);

beforeEach(() => {
  vi.mocked(hasOpened).mockResolvedValue(false);
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2027-01-10T12:00:00+07:00");
});
afterEach(() => vi.useRealTimers());

test("the pager shows the next event and leads to it", async () => {
  given(event, news);
  render(await NextEvent());
  expect(screen.getByText("กิจกรรม onsite ครั้งหน้า")).toBeInTheDocument();
  expect(screen.getByText(/พุธ 13 ม.ค. เวลา 17.00 น./)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "ดูรายละเอียดประชุมสามัญ" }),
  ).toHaveAttribute("href", `/news/${event.id}`);
});

test("a hand points at the pager until the event was opened", async () => {
  given(event);
  const hand = () => screen.getByRole("link").querySelector("img");
  const { rerender } = render(await NextEvent());
  expect(hand()).toBeInTheDocument();

  vi.mocked(hasOpened).mockResolvedValue(true);
  rerender(await NextEvent());
  expect(hand()).toBeNull();

  vi.mocked(hasOpened).mockRejectedValue(new Error("no answer"));
  rerender(await NextEvent());
  expect(hand()).toBeNull();
});

test("on the day itself the pager shows the time and the place", async () => {
  vi.setSystemTime("2027-01-13T08:00:00+07:00");
  given(event);
  render(await NextEvent());
  expect(screen.getByText("วันนี้")).toBeInTheDocument();
  expect(screen.getByText("17.00 น. ที่ หอประชุม")).toBeInTheDocument();
});

test("the pager says when the time was changed", async () => {
  given({ ...event, previous_starts_at: "2027-01-13T09:00:00+00:00" });
  render(await NextEvent());
  expect(screen.getByText("เปลี่ยนเวลาแล้ว")).toBeInTheDocument();
  expect(screen.getByText("16.00").tagName).toBe("S");
});

test("the pager says so when nothing is planned", async () => {
  given(news);
  render(await NextEvent());
  expect(screen.getByText("ยังไม่มีนัดใหม่")).toBeInTheDocument();
  expect(screen.queryByRole("link")).toBeNull();
});

test("the latest card leaves out what is on the pager", async () => {
  given(event, news);
  const { rerender } = render(await LatestAnnouncement({ pager: true }));
  expect(screen.getByRole("link")).toHaveTextContent(
    "ประกาศล่าสุด วันนี้ 09.00 น.ภารกิจสัปดาห์ใหม่มาแล้ว",
  );
  rerender(await LatestAnnouncement({ pager: false }));
  expect(screen.getByRole("link")).toHaveTextContent("ประชุมสามัญ");
});

test("the latest card says when an event was cancelled", async () => {
  given({ ...event, cancelled: true, upcoming: false });
  render(await LatestAnnouncement({ pager: true }));
  expect(screen.getByRole("link")).toHaveTextContent(/ยกเลิกกิจกรรม/);
});

test("the latest card is not a link without announcements", async () => {
  given();
  render(await LatestAnnouncement({ pager: true }));
  expect(screen.getByText("ยังไม่มีประกาศ")).toBeInTheDocument();
  expect(screen.queryByRole("link")).toBeNull();
});
