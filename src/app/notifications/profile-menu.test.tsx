import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Notification } from "@/lib/notifications/schema";
import { useNotifications } from "@/lib/notifications/store";
import { ProfileMenu } from "./profile-menu";

vi.mock("@/lib/notifications/store", () => ({ useNotifications: vi.fn() }));

const letter = (is_unread: boolean): Notification => ({
  kind: "letter",
  id: "00000000-0000-4000-8000-000000000001",
  is_open: false,
  is_unread,
  happened_at: "2027-01-11T02:00:00+00:00",
});
const given = (...items: Notification[]) =>
  vi.mocked(useNotifications).mockReturnValue({ items, at: new Date() });
const show = () =>
  render(
    <ProfileMenu className="">
      <i />
    </ProfileMenu>,
  );

beforeEach(() => given());

test("says nothing when nothing is new", () => {
  given(letter(false));
  show();
  expect(screen.getByRole("button", { name: "เมนูของฉัน" })).toBeInTheDocument();
});

test("opens, and closes with Escape or a tap somewhere else", () => {
  given(letter(true), letter(true));
  show();
  const button = screen.getByRole("button", {
    name: "เมนูของฉัน มีแจ้งเตือนใหม่ 2 เรื่อง",
  });
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.click(button);
  expect(screen.getByRole("link", { name: /^แจ้งเตือน/ })).toHaveAttribute(
    "href",
    "/notifications",
  );
  expect(screen.getByRole("link", { name: "โปรไฟล์ของฉัน" })).toHaveAttribute(
    "href",
    "/profile",
  );
  fireEvent.keyDown(document.body, { key: "Escape" });
  expect(screen.queryByRole("link")).toBeNull();
  expect(button).toHaveFocus();

  fireEvent.click(button);
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("link")).toBeNull();
});
