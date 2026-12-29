import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { RoleHolder } from "@/lib/staff/admin";
import { setAdmin } from "./actions";
import { RolesBoard } from "./board";

vi.mock("./actions", () => ({ setAdmin: vi.fn() }));

const person = (id: string, more: Partial<RoleHolder> = {}): RoleHolder => ({
  id,
  name: id,
  login: `${id}@example.test`,
  department: "HR",
  signed_in: true,
  roles: [],
  ...more,
});
const people = [
  person("Ann", { roles: ["admin"] }),
  person("Ben", { signed_in: false }),
];

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(setAdmin).mockReset();
  render(<RolesBoard header={<h1>สิทธิ์ผู้ดูแล</h1>} people={people} />);
});

test("lists only the admins", () => {
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toHaveTextContent("AnnHRAnn@example.test");
});

test("takes the role away after asking", async () => {
  fireEvent.click(screen.getByRole("button", { name: "ถอนสิทธิ์ Ann" }));
  expect(setAdmin).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: "ถอนสิทธิ์" }));
  expect(setAdmin).toHaveBeenCalledExactlyOnceWith("Ann", false);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("says what an admin can see before making someone one", async () => {
  fireEvent.click(screen.getByRole("button", { name: "เพิ่มผู้ดูแล" }));
  const dialog = within(screen.getByRole("dialog"));
  const search = dialog.getByLabelText("ใคร");
  fireEvent.change(search, { target: { value: "ann" } });
  expect(dialog.getByRole("status")).toHaveTextContent("เป็นผู้ดูแลอยู่แล้ว");
  fireEvent.change(search, { target: { value: "ben" } });
  fireEvent.click(dialog.getByRole("button", { name: /^Ben/ }));
  expect(dialog.getByText(/ยังไม่เคยเข้าเว็บ/)).toBeVisible();
  expect(dialog.getByText(/Mental Health/)).toBeVisible();
  expect(dialog.getByText(/Ben@example.test/)).toBeVisible();
  expect(setAdmin).not.toHaveBeenCalled();
  fireEvent.click(dialog.getByRole("button", { name: "ให้สิทธิ์" }));
  expect(setAdmin).toHaveBeenCalledExactlyOnceWith("Ben", true);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("stays open when saving is refused", async () => {
  vi.mocked(setAdmin).mockResolvedValue("ต้องเหลืออย่างน้อย 1 คน");
  fireEvent.click(screen.getByRole("button", { name: "ถอนสิทธิ์ Ann" }));
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.click(dialog.getByRole("button", { name: "ถอนสิทธิ์" }));
  expect(await screen.findByText("ต้องเหลืออย่างน้อย 1 คน")).toBeVisible();
});
