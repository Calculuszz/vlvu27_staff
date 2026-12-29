import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { StaffPerson } from "@/lib/staff/admin";
import {
  importStaff,
  previewImport,
  saveStaff,
  setStaffActive,
} from "./actions";
import { StaffBoard } from "./board";

vi.mock("./actions", () => ({
  importStaff: vi.fn(),
  previewImport: vi.fn(),
  saveStaff: vi.fn(),
  setStaffActive: vi.fn(),
}));

const person = (n: number, more: Partial<StaffPerson> = {}): StaffPerson => ({
  id: `id-${n}`,
  student_id: `680000000${n}`,
  email: "",
  full_name: "",
  nickname: `Person ${n}`,
  department: "Stage",
  faculty: "",
  major: "",
  year: "",
  favorite_foods: "",
  active: true,
  signed_in: true,
  ...more,
});
const people = [
  person(1),
  person(2, { signed_in: false, department: "HR" }),
  person(3, { active: false }),
];
const login = (n: number, email: string | null = null) => ({
  student_id: `680000000${n}`,
  email,
});
const edit = (n: number) =>
  fireEvent.click(screen.getByRole("button", { name: `แก้ข้อมูล Person ${n}` }));
const choose = (text: string) =>
  fireEvent.change(
    document.querySelector<HTMLInputElement>("input[type=file]")!,
    { target: { files: [new File([text], "hr.csv")] } },
  );

beforeEach(() => {
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.resetAllMocks();
  render(<StaffBoard people={people} departments={["Stage", "HR"]} />);
});

test("counts who can come in and finds people", async () => {
  expect(screen.getByText(/เข้าเว็บได้ 2 คน/)).toBeVisible();
  expect(screen.getByText(/ยังไม่เคยเข้าเว็บ 1 คน/)).toBeVisible();
  fireEvent.change(screen.getByLabelText("ค้นหา"), {
    target: { value: "6800000003" },
  });
  expect(screen.getAllByRole("row")).toHaveLength(2);
  expect(screen.getByRole("row", { name: /Person 3/ })).toHaveTextContent(
    "ปิดอยู่",
  );
});

test("adds someone, and says which field is wrong first", async () => {
  fireEvent.click(screen.getByRole("button", { name: "เพิ่มทีละคน" }));
  fireEvent.change(screen.getByLabelText("รหัสนิสิต"), {
    target: { value: "12" },
  });
  fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
  expect(screen.getByText("รหัสนิสิตต้องมี 10 หลัก")).toBeVisible();
  expect(saveStaff).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("รหัสนิสิต"), {
    target: { value: "1234567890" },
  });
  fireEvent.change(screen.getByLabelText("ของที่ชอบกิน"), {
    target: { value: "ชาไทย,ส้มตำ" },
  });
  fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
  expect(saveStaff).toHaveBeenCalledExactlyOnceWith(
    null,
    expect.objectContaining({
      student_id: "1234567890",
      favorite_foods: "ชาไทย, ส้มตำ",
    }),
  );
  expect(await screen.findByText("เพิ่มคนใหม่แล้ว")).toBeVisible();
});

test("asks again before changing how someone who came in signs in", async () => {
  edit(1);
  fireEvent.change(screen.getByLabelText("อีเมล"), {
    target: { value: "one@example.test" },
  });
  fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
  expect(saveStaff).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "ยืนยันบันทึก" }));
  expect(saveStaff).toHaveBeenCalledOnce();
});

test("turns someone off after asking, and on at once", async () => {
  edit(1);
  fireEvent.click(screen.getByRole("button", { name: "ปิดไม่ให้เข้าเว็บ" }));
  expect(setStaffActive).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "ยืนยันปิด" }));
  expect(setStaffActive).toHaveBeenLastCalledWith("id-1", false);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  edit(3);
  fireEvent.click(screen.getByRole("button", { name: "เปิดให้เข้าเว็บ" }));
  expect(setStaffActive).toHaveBeenLastCalledWith("id-3", true);
});

test("shows what a file would do before importing the good rows", async () => {
  vi.mocked(previewImport).mockResolvedValue([
    { staff_id: "id-1", status: "changed", ...login(1) },
    { staff_id: null, status: "new", ...login(9) },
    { staff_id: "id-3", status: "clash", ...login(3) },
  ]);
  vi.mocked(importStaff).mockResolvedValue({ added: 1, changed: 1 });
  choose(
    "รหัสนิสิต,ชื่อเล่น,ฝ่าย\n6800000001,Person 1,HR\n6800000009,New,HR\n6800000003,Person 3,\n12,Bad,",
  );
  expect(
    await screen.findByRole("heading", { name: "ตรวจไฟล์ก่อนนำเข้า" }),
  ).toBeVisible();
  const wrong = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(wrong).toHaveLength(2);
  expect(wrong[0]).toHaveTextContent("ตรงกับคนละคนในรายชื่อ");
  expect(wrong[1]).toHaveTextContent("ต้องมี 10 หลัก");
  expect(screen.getByText("เพิ่มใหม่ 1 คน")).toBeVisible();
  expect(screen.getByText("ฝ่าย Stage เป็น HR")).toBeInTheDocument();
  expect(screen.getByText("อยู่ในเว็บแต่ไม่อยู่ในไฟล์ 1 คน")).toBeVisible();
  expect(importStaff).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "นำเข้า 2 คนที่ถูก" }));
  expect(vi.mocked(importStaff).mock.calls[0]![0]).toHaveLength(2);
  expect(await screen.findByText("นำเข้าแล้ว เพิ่ม 1 คน อัปเดต 1 คน")).toBeVisible();
});

test("only announces a new email for someone who gets it", async () => {
  // Neither has signed in, but the first has a role.
  vi.mocked(previewImport).mockResolvedValue([
    { staff_id: "id-1", status: "changed", ...login(1) },
    { staff_id: "id-2", status: "changed", ...login(2, "two@example.test") },
  ]);
  choose(
    "รหัสนิสิต,อีเมล,ฝ่าย\n6800000001,one@example.test,HR\n6800000002,two@example.test,",
  );
  expect(await screen.findByText("ฝ่าย Stage เป็น HR")).toBeInTheDocument();
  expect(screen.getByText("อีเมล ว่าง เป็น two@example.test")).toBeInTheDocument();
});

test("a file that cannot be read changes nothing", async () => {
  choose("ชื่อเล่น\nก");
  expect(await screen.findByText(/ไม่เจอหัวคอลัมน์รหัสนิสิต/)).toBeVisible();
  expect(previewImport).not.toHaveBeenCalled();
});
