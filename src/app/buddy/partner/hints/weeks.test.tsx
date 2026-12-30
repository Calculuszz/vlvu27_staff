import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { PartnerHint } from "@/lib/hints/schema";
import { openHint } from "./actions";
import { Weeks } from "./weeks";

vi.mock("./actions", () => ({ openHint: vi.fn() }));

const chat = "00000000-0000-4000-8000-000000000001";
const hints: PartnerHint[] = [
  { number: 1, opens_on: "2027-01-06", state: "read", body: "ตึกแมว" },
  { number: 2, opens_on: "2027-01-11", state: "empty", body: null },
  { number: 3, opens_on: "2027-01-18", state: "new", body: null },
  { number: 4, opens_on: "2099-01-05", state: "locked", body: null },
];
const show = () =>
  render(<Weeks hints={hints} name="เจ้าหญิงเทปยืด" chat={chat} />);
const week = (n: number) =>
  screen.getByRole("button", { name: new RegExp(`สัปดาห์ที่\\s*${n}`) });
const envelope = () => screen.getByRole("button", { name: "เปิดซองคำใบ้" });

beforeEach(() => vi.resetAllMocks());

test("starts with the hint that waits, and opens it only when pressed", async () => {
  vi.mocked(openHint).mockResolvedValue({ body: "ชาเย็นหวานน้อย" });
  show();
  expect(week(3)).toHaveAttribute("aria-pressed", "true");
  screen.getByRole("heading", { name: "คำใบ้สัปดาห์ที่ 3 มาแล้ว" });
  expect(openHint).not.toHaveBeenCalled();

  fireEvent.click(envelope());
  expect(await screen.findByText("ชาเย็นหวานน้อย")).toBeVisible();
  expect(openHint).toHaveBeenCalledWith(chat, 3);
  expect(week(3)).toHaveTextContent("อ่านแล้ว");

  // It stays open.
  fireEvent.click(week(1));
  screen.getByText("ตึกแมว");
  fireEvent.click(week(3));
  screen.getByText("ชาเย็นหวานน้อย");
});

test("says why there is nothing to read", () => {
  show();
  fireEvent.click(week(2));
  screen.getByRole("heading", { name: "คู่ยังไม่ได้เขียนข้อนี้" });
  expect(screen.getByRole("link", { name: "ทักไปทวงคำใบ้" })).toHaveAttribute(
    "href",
    `/buddy/messages?chat=${chat}`,
  );
  fireEvent.click(week(4));
  screen.getByRole("heading", { name: "ข้อสุดท้ายเปิดวันที่ 5 ม.ค." });
  expect(screen.queryByRole("link")).toBeNull();
});

test("an envelope that does not open stays closed and says so", async () => {
  vi.mocked(openHint).mockRejectedValueOnce(new Error("offline"));
  show();
  fireEvent.click(envelope());
  await screen.findByText(/เน็ตหลุด/);
  expect(envelope()).toBeEnabled();
});
