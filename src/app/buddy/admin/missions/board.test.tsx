import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Mission, MissionInput } from "@/lib/missions/schema";
import { closeMission, saveMission } from "./actions";
import { MissionBoard } from "./board";

vi.mock("./actions", () => ({ closeMission: vi.fn(), saveMission: vi.fn() }));
const router = { replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const suggestion: MissionInput = {
  title: "",
  details: "",
  kind: "weekly",
  weekNo: "4",
  startsOn: "2027-01-18",
  endsOn: "2027-01-24",
};
const open: Mission = {
  id: "00000000-0000-0000-0000-000000000003",
  title: "กินข้าวด้วยกัน",
  details: "นัดวันกับคู่ในแชท",
  kind: "weekly",
  weekNo: "3",
  startsOn: "2027-01-11",
  endsOn: "2027-01-17",
  status: "open",
  confirmed: false,
};

function show(mission?: Mission) {
  return render(
    <MissionBoard
      missions={mission ? [mission] : []}
      mission={mission}
      suggestion={suggestion}
    />,
  );
}
function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

test("publishes a new mission with the suggested week and dates", async () => {
  vi.mocked(saveMission).mockResolvedValue({ id: "new" });
  show();
  type("ชื่อภารกิจ", " ฟังเพลงเดียวกัน ");
  type("วิธีทำ", "เลือกเพลงด้วยกัน");
  press("ลงภารกิจ");

  await waitFor(() =>
    expect(router.replace).toHaveBeenCalledWith(
      "/buddy/admin/missions/new?added=1",
    ),
  );
  expect(saveMission).toHaveBeenCalledWith(
    null,
    { ...suggestion, title: "ฟังเพลงเดียวกัน", details: "เลือกเพลงด้วยกัน" },
    true,
  );
});

test("a special mission has no week and says what it is worth", async () => {
  vi.mocked(saveMission).mockResolvedValue({ id: "new" });
  show();
  fireEvent.click(screen.getByRole("radio", { name: /พิเศษ 20 คะแนน/ }));
  expect(screen.queryByLabelText("สัปดาห์ที่")).not.toBeInTheDocument();
  type("ชื่อภารกิจ", "ถ่ายรูปคู่");
  type("วิธีทำ", "ถ่ายรูปด้วยกัน");
  press("บันทึกร่าง");

  await waitFor(() => expect(saveMission).toHaveBeenCalledOnce());
  expect(saveMission).toHaveBeenCalledWith(
    null,
    expect.objectContaining({ kind: "special" }),
    false,
  );
});

test("shows every mistake at its field and does not save", () => {
  show();
  type("วันสิ้นสุด", "2027-01-17");
  type("สัปดาห์ที่", "0");
  press("ลงภารกิจ");

  expect(screen.getByLabelText("ชื่อภารกิจ")).toHaveAccessibleDescription(
    "ใส่ชื่อภารกิจ",
  );
  expect(screen.getByLabelText("วิธีทำ")).toHaveAccessibleDescription("ใส่วิธีทำ");
  expect(screen.getByLabelText("วันสิ้นสุด")).toHaveAccessibleDescription(
    "วันสิ้นสุดต้องไม่มาก่อนวันเริ่ม",
  );
  expect(screen.getByLabelText("สัปดาห์ที่")).toHaveAccessibleDescription(
    "ใส่เลขสัปดาห์ 1 ถึง 99",
  );
  expect(saveMission).not.toHaveBeenCalled();

  type("ชื่อภารกิจ", "ฟังเพลง");
  expect(screen.queryByText("ใส่ชื่อภารกิจ")).not.toBeInTheDocument();
});

test("keeps what was typed when saving fails", async () => {
  vi.mocked(saveMission).mockResolvedValue({ error: "สัปดาห์นี้มีภารกิจแล้ว" });
  show(open);
  type("ชื่อภารกิจ", "กินข้าวเย็น");
  press("บันทึก");
  expect(await screen.findByText("สัปดาห์นี้มีภารกิจแล้ว")).toBeInTheDocument();
  expect(screen.getByLabelText("ชื่อภารกิจ")).toHaveValue("กินข้าวเย็น");
});

test("closes an open mission after a second press and shows the new dates", async () => {
  vi.mocked(closeMission).mockResolvedValue(undefined);
  const { rerender } = show(open);
  press("ปิดภารกิจ");
  expect(closeMission).not.toHaveBeenCalled();
  press("ยืนยันปิด");
  expect(await screen.findByText("ปิดภารกิจแล้ว")).toBeInTheDocument();
  expect(closeMission).toHaveBeenCalledWith(open.id);

  const closed: Mission = { ...open, endsOn: "2027-01-12", status: "closed" };
  rerender(
    <MissionBoard
      missions={[closed]}
      mission={closed}
      suggestion={suggestion}
    />,
  );
  expect(screen.getByLabelText("วันสิ้นสุด")).toHaveValue("2027-01-12");
  expect(
    screen.queryByRole("button", { name: "ปิดภารกิจ" }),
  ).not.toBeInTheDocument();
});

test("locks the kind and the week once someone has confirmed", () => {
  show({ ...open, confirmed: true });
  expect(screen.getByLabelText("สัปดาห์ที่")).toBeDisabled();
  expect(screen.getByRole("radio", { name: /พิเศษ/ })).toBeDisabled();
  expect(screen.getByText(/มีคนยืนยันภารกิจนี้แล้ว/)).toBeInTheDocument();
  expect(screen.getByLabelText("ชื่อภารกิจ")).toBeEnabled();
  expect(screen.getByLabelText("วันสิ้นสุด")).toBeEnabled();
});

test("asks before leaving what was not saved", () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  show(open);
  const link = screen.getByRole("link", { name: "เพิ่มภารกิจ" });
  type("ชื่อภารกิจ", "กินข้าวเย็น");
  expect(fireEvent.click(link)).toBe(false);
  expect(confirm).toHaveBeenCalledOnce();
});
