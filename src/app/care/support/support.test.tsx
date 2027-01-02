import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Activity } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import type { OpenRequest } from "@/lib/support/data";
import { cancelSupportRequest, requestSupport } from "./actions";
import { signedOut } from "@/lib/staff/messages";
import { Support } from "./support";

vi.mock("./actions", () => ({
  requestSupport: vi.fn(),
  cancelSupportRequest: vi.fn(),
}));

const open: OpenRequest = {
  topic: "mind",
  channel: "line",
  contact: "someone",
  details: "หลังหกโมง",
  requested: "จันทร์ 11 ม.ค.",
  due: "พุธ 13 ม.ค.",
  opened: null,
  contacted: null,
  overdue: false,
};
const pick = (name: string) =>
  fireEvent.click(screen.getByRole("radio", { name }));
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const contact = () => screen.getByLabelText(/LINE ID|ชื่อ IG/);
const type = (value: string) =>
  fireEvent.change(contact(), { target: { value } });

beforeEach(() => {
  vi.mocked(requestSupport).mockReset();
  vi.mocked(cancelSupportRequest).mockReset();
});

test("says who sees a request and shows the hotline before sending", () => {
  render(<Support request={null} />);
  const notice = screen.getByRole("region", { name: "ก่อนส่ง" });
  expect(notice).toHaveTextContent(/ใครเห็น: HR 2 คนที่รับเรื่องเท่านั้น/);
  for (const part of ["ใช้ทำอะไร", "เก็บอะไร", "เก็บถึงเมื่อไร", "ถามเรื่องข้อมูล"]) {
    expect(notice).toHaveTextContent(part);
  }
  expect(screen.getByText(/ไม่ใช่ช่องทางฉุกเฉิน/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /1323/ })).toHaveAttribute(
    "href",
    "tel:1323",
  );
});

test("sends a request, then says HR has it", async () => {
  render(<Support request={null} />);
  pick("การเรียน");
  pick("IG");
  expect(contact()).toHaveAccessibleName("ชื่อ IG");
  type(" some.one ");
  press("ส่งให้ HR");

  const heading = await screen.findByRole("heading", {
    name: "HR ได้รับคำขอแล้ว",
  });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(requestSupport).toHaveBeenCalledWith({
    topic: "study",
    channel: "instagram",
    contact: "some.one",
    details: "",
  });
});

test("points out what is missing and keeps the rest", () => {
  render(<Support request={null} />);
  pick("LINE");
  type("  ");
  press("ส่งให้ HR");
  expect(screen.getByText("ยังส่งไม่ได้ ขาดอีก 2 ช่อง")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "ก่อนส่ง" })).toBeInTheDocument();
  expect(contact()).toHaveAccessibleDescription(/ใส่ LINE ID หรือชื่อ IG/);
  expect(screen.getByRole("radio", { name: "LINE" })).toBeChecked();

  type("someone");
  pick("ยังบอกไม่ถูก");
  expect(screen.queryByText(/ยังส่งไม่ได้/)).not.toBeInTheDocument();
  expect(requestSupport).not.toHaveBeenCalled();
});

test("keeps what was typed when sending fails", async () => {
  vi.mocked(requestSupport).mockRejectedValueOnce(new Error("offline"));
  render(<Support request={null} />);
  pick("สุขภาพใจ");
  pick("LINE");
  type("someone");
  press("ส่งให้ HR");
  await screen.findByRole("heading", { name: "ยังส่งไม่สำเร็จ" });
  expect(screen.getByRole("link", { name: /1323/ })).toBeInTheDocument();
  press("กลับไปแก้ข้อความ");
  expect(contact()).toHaveValue("someone");
  press("ส่งให้ HR");
  await screen.findByRole("heading", { name: "HR ได้รับคำขอแล้ว" });
});

test("shows an open request and lets its contact be changed", async () => {
  render(<Support request={open} />);
  expect(screen.getByText("ภายในพุธ 13 ม.ค.")).toBeInTheDocument();
  press("แก้ช่องทางติดต่อ");
  expect(screen.getByRole("radio", { name: "สุขภาพใจ" })).toBeChecked();
  type("someone.else");
  press("บันทึก");
  await screen.findByRole("button", { name: "แก้ช่องทางติดต่อ" });
  expect(vi.mocked(requestSupport).mock.calls[0]?.[0]).toMatchObject({
    contact: "someone.else",
    details: "หลังหกโมง",
  });
});

test("asks before cancelling a request", async () => {
  render(<Support request={open} />);
  press("ยกเลิกคำขอ");
  expect(cancelSupportRequest).not.toHaveBeenCalled();
  press("ยืนยันยกเลิกและลบ");
  await screen.findByRole("heading", { name: "ยกเลิกคำขอแล้ว" });
  expect(cancelSupportRequest).toHaveBeenCalledOnce();
});

test("says when HR has read the request and got in touch", () => {
  render(
    <Support
      request={{ ...open, opened: "อังคาร 12 ม.ค.", contacted: "พุธ 13 ม.ค." }}
    />,
  );
  expect(screen.getByText("HR เปิดอ่านแล้ว")).toBeInTheDocument();
  expect(screen.getAllByAltText("เสร็จแล้ว")).toHaveLength(3);
  expect(screen.queryByAltText("รออยู่")).not.toBeInTheDocument();
});

test("admits it when HR is late", () => {
  render(<Support request={{ ...open, overdue: true }} />);
  expect(
    screen.getByRole("heading", { name: /ช้ากว่ากำหนด/ }),
  ).toBeInTheDocument();
  expect(screen.getByText("เพราะเลยกำหนดพุธ 13 ม.ค.")).toBeInTheDocument();
  expect(screen.getByText(/ไม่ต้องรอ HR/)).toBeInTheDocument();
});

test("asks to sign in again without losing what was written", async () => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(requestSupport).mockResolvedValue(signedOut);
  render(<Support request={null} />);
  pick("การเรียน");
  pick("LINE");
  type("someone");
  press("ส่งให้ HR");
  const sheet = await screen.findByRole("dialog", {
    name: "เข้าสู่ระบบอีกครั้ง",
  });
  expect(sheet.querySelector("form")).toHaveAttribute("target", "_blank");
  expect(contact()).toHaveValue("someone");
});

test("shows the request, and not that it was sent, after coming back", async () => {
  // Next.js keeps a page like this after leaving it.
  const page = (mode: "visible" | "hidden", request: OpenRequest | null) => (
    <Activity mode={mode}>
      <Support request={request} />
    </Activity>
  );
  const { rerender } = render(page("visible", null));
  pick("การเรียน");
  pick("LINE");
  type("someone");
  press("ส่งให้ HR");
  await screen.findByRole("heading", { name: "HR ได้รับคำขอแล้ว" });

  rerender(page("hidden", open));
  rerender(page("visible", open));
  expect(screen.getByRole("heading", { name: /กำลังดูแล/ })).toBeInTheDocument();

  // A change that was not saved is still there.
  press("แก้ช่องทางติดต่อ");
  type("someone.else");
  rerender(page("hidden", open));
  rerender(page("visible", open));
  expect(contact()).toHaveValue("someone.else");
});
