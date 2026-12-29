import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { saveFoods } from "@/app/profile/foods/actions";
import { signedOut } from "@/lib/staff/messages";
import { redrawPicture } from "@/lib/thanks/picture";
import { saveBuddyProfile } from "./actions";
import { SetupForm } from "./form";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./actions", () => ({ saveBuddyProfile: vi.fn() }));
vi.mock("@/app/profile/foods/actions", () => ({ saveFoods: vi.fn() }));
// jsdom cannot draw.
vi.mock("@/lib/thanks/picture", () => ({ redrawPicture: vi.fn() }));

const staff = {
  nickname: "มะปราง",
  full_name: "Somying Jaidee",
  faculty: "Arts",
  year: 2,
  department: null,
};
const blank = {
  alias: "Mango",
  hint: null,
  expectation: null,
  birthday: null,
  photo: null,
};
const show = (props: Partial<React.ComponentProps<typeof SetupForm>> = {}) =>
  render(<SetupForm saved={null} savedFoods={[]} staff={staff} {...props} />);
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const choose = (file: File) =>
  fireEvent.change(screen.getByLabelText(/แปะรูปคุณ/), {
    target: { files: [file] },
  });

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn();
  // jsdom has no showModal.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

test("an alias is enough, and the rest can stay empty", async () => {
  show({ next: "/buddy" });
  expect(screen.getByText("Somying Jaidee")).toBeInTheDocument();
  press("หน้าต่อไป");
  screen.getByText("ตั้งชื่อในวงการก่อน");
  expect(saveBuddyProfile).not.toHaveBeenCalled();

  write("ชื่อในวงการ", "Mango");
  press("หน้าต่อไป");
  const second = await screen.findByRole("heading", { name: /ทิ้งคำใบ้/ });
  await waitFor(() => expect(second).toHaveFocus());
  expect(saveBuddyProfile).toHaveBeenLastCalledWith(blank);
  press("หน้าต่อไป");
  await screen.findByText("หน้า 3 จาก 3");
  press("บันทึก");
  await waitFor(() => expect(push).toHaveBeenCalledWith("/buddy"));
});

test("shows a refused alias at its box and keeps everything else", async () => {
  show({ saved: { ...blank, hint: "แมว" } });
  screen.getByText("ใช้ชื่อนี้ได้");
  write("ชื่อในวงการ", "Somying");
  screen.getByText(/แชทเก่าจะขึ้นชื่อใหม่/);
  press("หน้าต่อไป");
  screen.getByText(/ใช้ชื่อเล่นหรือชื่อจริงไม่ได้/);
  expect(saveBuddyProfile).not.toHaveBeenCalled();

  vi.mocked(saveBuddyProfile).mockResolvedValueOnce({ alias: "ชื่อนี้มีคนใช้แล้ว" });
  write("ชื่อในวงการ", "Papaya");
  press("หน้าต่อไป");
  await screen.findByText("ชื่อนี้มีคนใช้แล้ว");
  const box = screen.getByLabelText("ชื่อในวงการ");
  expect(box).toHaveValue("Papaya");
  expect(box).toHaveFocus();

  write("ชื่อในวงการ", "Durian");
  press("หน้าต่อไป");
  expect(await screen.findByLabelText("คำใบ้จากคุณ")).toHaveValue("แมว");
});

test("saves the hint, the foods and the birthday, and stays here", async () => {
  show({ saved: blank, savedFoods: ["ชาเย็น"] });
  press("หน้าต่อไป");
  await screen.findByLabelText("คำใบ้จากคุณ");
  write("คำใบ้จากคุณ", "ชอบแมว");
  write("เพิ่มทีละอย่าง", "ส้มตำ");
  press("หน้าต่อไป");
  await screen.findByLabelText("วันเกิด");
  expect(saveFoods).toHaveBeenCalledWith(["ชาเย็น", "ส้มตำ"]);
  write("วันเกิด", "2006-02-03");
  press("บันทึก");
  await screen.findByText("บันทึกแล้ว");
  expect(saveBuddyProfile).toHaveBeenLastCalledWith({
    ...blank,
    hint: "ชอบแมว",
    birthday: "2006-02-03",
  });
  expect(push).not.toHaveBeenCalled();
});

test("explains a photo that cannot be used, and takes another", async () => {
  show({ saved: blank });
  const big = new File(["x"], "big.jpg", { type: "image/jpeg" });
  Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
  choose(big);
  screen.getByText("รูปนี้ใหญ่เกินไป");
  expect(screen.getByRole("button", { name: "หน้าต่อไป" })).toBeDisabled();

  vi.mocked(redrawPicture).mockRejectedValueOnce(new Error("not a photo"));
  choose(new File(["x"], "a.png", { type: "image/png" }));
  await screen.findByText("เปิดรูปนี้ไม่ได้");

  vi.mocked(redrawPicture).mockResolvedValueOnce("/9j/");
  fireEvent.change(await screen.findByLabelText("เลือกรูปใหม่"), {
    target: { files: [new File(["x"], "b.png", { type: "image/png" })] },
  });
  await screen.findByRole("button", { name: "เอารูปออก" });
  press("หน้าต่อไป");
  await screen.findByText("หน้า 2 จาก 3");
  expect(saveBuddyProfile).toHaveBeenCalledWith({ ...blank, photo: "/9j/" });
});

test("keeps what was written when saving fails", async () => {
  show();
  write("ชื่อในวงการ", "Mango");
  vi.mocked(saveBuddyProfile).mockRejectedValueOnce(new Error("offline"));
  press("หน้าต่อไป");
  await screen.findByText(/เน็ตหลุด/);
  vi.mocked(saveBuddyProfile).mockResolvedValueOnce({ other: signedOut });
  press("หน้าต่อไป");
  await screen.findByRole("heading", { name: "เข้าสู่ระบบอีกครั้ง" });
  expect(screen.getByLabelText("ชื่อในวงการ")).toHaveValue("Mango");
});
