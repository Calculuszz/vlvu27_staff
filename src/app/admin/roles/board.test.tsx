import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { RoleHolder } from "@/lib/staff/admin";
import { saveRoles } from "./actions";
import { RolesBoard } from "./board";

vi.mock("./actions", () => ({ saveRoles: vi.fn() }));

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
  person("Ann", { roles: ["buddy_admin", "care_admin"] }),
  person("Ben", { signed_in: false }),
];

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(saveRoles).mockReset();
  render(<RolesBoard header={<h1>สิทธิ์ผู้ใช้</h1>} people={people} />);
});

test("shows a row for each role", () => {
  const rows = screen.getAllByRole("row").slice(1);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveTextContent("AnnBuddy–Budder Admin");
  expect(rows[1]).toHaveTextContent("AnnMental Health Admin");
});

test("saves only what changed", async () => {
  fireEvent.click(screen.getAllByRole("button", { name: "แก้สิทธิ์ Ann" })[0]!);
  const save = screen.getByRole("button", { name: "บันทึก" });
  expect(save).toBeDisabled();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Mental Health Admin" }),
  );
  fireEvent.click(save);
  expect(saveRoles).toHaveBeenCalledExactlyOnceWith("Ann", [
    { role: "care_admin", granted: false },
  ]);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("asks again before someone can give out roles", async () => {
  fireEvent.click(screen.getByRole("button", { name: "เพิ่มผู้ดูแล" }));
  fireEvent.change(screen.getByLabelText("ใคร"), { target: { value: "ben" } });
  fireEvent.click(screen.getByRole("button", { name: /^Ben/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/ยังไม่เคยเข้าเว็บ/)).toBeVisible();
  fireEvent.click(dialog.getByRole("checkbox", { name: "ผู้ดูแลระบบหลัก" }));
  fireEvent.click(dialog.getByRole("button", { name: "บันทึก" }));
  expect(saveRoles).not.toHaveBeenCalled();
  expect(dialog.getByRole("alert")).toHaveTextContent("Ben@example.test");
  fireEvent.click(dialog.getByRole("button", { name: "ยืนยันให้สิทธิ์" }));
  expect(saveRoles).toHaveBeenCalledExactlyOnceWith("Ben", [
    { role: "system_admin", granted: true },
  ]);
});

test("stays open when saving is refused", async () => {
  vi.mocked(saveRoles).mockResolvedValue("ต้องเหลืออย่างน้อย 1 คน");
  fireEvent.click(screen.getAllByRole("button", { name: "แก้สิทธิ์ Ann" })[0]!);
  fireEvent.click(screen.getByRole("checkbox", { name: "Buddy–Budder Admin" }));
  fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
  expect(await screen.findByText("ต้องเหลืออย่างน้อย 1 คน")).toBeVisible();
});
