import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { DeskRequest } from "@/lib/support/desk";
import { moveRequest, openContact } from "./actions";
import { SupportDesk } from "./desk";

vi.mock("./actions", () => ({ moveRequest: vi.fn(), openContact: vi.fn() }));

const late: DeskRequest = {
  id: "00000000-0000-4000-8000-000000000001",
  topic: "mind",
  channel: "line",
  status: "waiting",
  handler: "HR สำรอง",
  mine: false,
  due: "เกินกำหนด 1 วัน",
  overdue: true,
  contacted: null,
  deleted: null,
  changed: false,
};
const caring: DeskRequest = {
  ...late,
  id: "00000000-0000-4000-8000-000000000002",
  topic: "project",
  channel: "instagram",
  status: "caring",
  overdue: false,
  contacted: "8 ม.ค.",
};
const closed: DeskRequest = {
  ...caring,
  id: "00000000-0000-4000-8000-000000000003",
  topic: "study",
  status: "closed",
  deleted: "5 ก.พ.",
};
const views = [
  { id: 1, viewer: "HR หลัก", channel: "line" as const, at: "วันนี้ 09.12 น." },
];
const show = (...requests: DeskRequest[]) =>
  render(<SupportDesk requests={requests} views={views} />);
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const panel = () => within(screen.getByRole("region", { name: "จัดการคำขอ" }));

beforeEach(() => {
  vi.mocked(moveRequest).mockReset();
  vi.mocked(openContact).mockReset();
});

test("puts the overdue request first and lets it be taken", async () => {
  show(late, caring);
  expect(panel().getByText(/เกิน 2 วันทำการแล้ว/)).toBeInTheDocument();
  press("รับเรื่องนี้");
  await vi.waitFor(() =>
    expect(moveRequest).toHaveBeenCalledWith({ id: late.id, step: "take" }),
  );
});

test("shows a contact only after it is opened", async () => {
  vi.mocked(openContact).mockResolvedValueOnce({
    found: { channel: "line", contact: "someone", details: "หลังหกโมง" },
  });
  show(late, caring);
  expect(openContact).not.toHaveBeenCalled();
  press("เปิดดู LINE ID");
  expect(await panel().findByText("someone")).toBeInTheDocument();
  expect(panel().getByText("หลังหกโมง")).toBeInTheDocument();

  press("งานโครงการ");
  expect(screen.queryByText("someone")).not.toBeInTheDocument();
  press("สุขภาพใจ");
  expect(screen.queryByText("someone")).not.toBeInTheDocument();
});

test("asks before closing", async () => {
  show(caring);
  expect(panel().getByText("ไม่มีเรื่องรอติดต่อ")).toBeInTheDocument();
  press("งานโครงการ");
  press("ปิดเรื่อง");
  expect(moveRequest).not.toHaveBeenCalled();
  press("ยืนยันปิดเรื่อง");
  await vi.waitFor(() =>
    expect(moveRequest).toHaveBeenCalledWith({ id: caring.id, step: "close" }),
  );
});

test("a closed request has no contact to open", () => {
  show(closed);
  expect(screen.getByText("ครบกำหนดลบ 5 ก.พ.")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /เปิดดู/ }),
  ).not.toBeInTheDocument();
});

test("says who looked, and what went wrong", async () => {
  vi.mocked(openContact).mockRejectedValueOnce(new Error("offline"));
  show(late);
  expect(
    screen.getByText("HR หลัก เปิดดู LINE ID วันนี้ 09.12 น."),
  ).toBeInTheDocument();
  press("เปิดดู LINE ID");
  expect(await screen.findByText(/เชื่อมต่อไม่ได้/)).toBeInTheDocument();
});
