import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AdminAnnouncement } from "@/lib/announcements/schema";
import { createClient } from "@/lib/supabase/client";
import {
  cancelAnnouncement,
  deleteAnnouncement,
  saveAnnouncement,
} from "./actions";
import { AnnouncementsBoard } from "./board";

vi.mock("./actions", () => ({
  saveAnnouncement: vi.fn(),
  cancelAnnouncement: vi.fn(),
  deleteAnnouncement: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/thanks/picture", () => ({
  redrawPicture: () => Promise.resolve(""),
}));

const live: AdminAnnouncement = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "event",
  title: "ประชุมสามัญ",
  body: "",
  day: "2099-01-13",
  clock: "17:00",
  place: "หอประชุม",
  picture: null,
  published: true,
  cancelled: false,
};
const draft: AdminAnnouncement = {
  ...live,
  id: "00000000-0000-4000-8000-000000000002",
  title: "ซ้อมใหญ่",
  day: null,
  published: false,
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const show = (...items: AdminAnnouncement[]) =>
  render(<AnnouncementsBoard header={null} items={items} />);

function fill() {
  type("ชื่อกิจกรรม", "ประชุมสามัญ");
  type("วันที่", "2099-01-13");
  type("เวลา", "17:00");
  type("สถานที่", "หอประชุม");
}

beforeEach(() => {
  vi.mocked(saveAnnouncement).mockReset();
  vi.mocked(cancelAnnouncement).mockReset();
  vi.mocked(deleteAnnouncement).mockReset();
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(() => vi.unstubAllGlobals());

test("publishes a complete event and empties the form", async () => {
  show();
  fill();
  expect(screen.getByText(/อังคาร 13 ม.ค. เวลา 17.00 น./)).toBeInTheDocument();
  press("ลงประกาศ");
  expect(await screen.findByText(/ลงประกาศแล้ว/)).toBeInTheDocument();
  expect(saveAnnouncement).toHaveBeenCalledWith(
    expect.objectContaining({
      kind: "event",
      title: "ประชุมสามัญ",
      day: "2099-01-13",
      clock: "17:00",
      place: "หอประชุม",
    }),
    true,
  );
  expect(screen.getByLabelText("ชื่อกิจกรรม")).toHaveValue("");
});

test("an incomplete event is kept as a draft and says what is missing", async () => {
  show();
  type("ชื่อกิจกรรม", "ประชุมสามัญ");
  press("ลงประกาศ");
  expect(await screen.findByText("ยังลงประกาศไม่ได้")).toBeInTheDocument();
  expect(
    screen.getByText(/แก้วันที่ เวลา และสถานที่ก่อน ข้อมูลที่กรอกเก็บเป็นร่างให้แล้ว/),
  ).toBeInTheDocument();
  expect(saveAnnouncement).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ title: "ประชุมสามัญ", day: null }),
    false,
  );
  expect(screen.getByLabelText("ชื่อกิจกรรม")).toHaveValue("ประชุมสามัญ");
  expect(screen.getByLabelText("วันที่")).toBeInvalid();
});

test("a day in the past is refused", async () => {
  show();
  fill();
  type("วันที่", "2020-01-13");
  press("ลงประกาศ");
  expect(
    await screen.findByText("วันที่นี้ผ่านไปแล้ว ตรวจปีอีกครั้ง"),
  ).toBeInTheDocument();
  expect(screen.getByText("[รอวันที่ที่ถูก]")).toBeInTheDocument();
  expect(saveAnnouncement).not.toHaveBeenCalledWith(expect.anything(), true);
});

test("a draft needs nothing but a name, and keeps its id between tries", async () => {
  vi.mocked(saveAnnouncement).mockResolvedValueOnce("บันทึกไม่สำเร็จ ลองอีกครั้ง");
  show();
  type("ชื่อกิจกรรม", "ซ้อมใหญ่");
  press("บันทึกร่าง");
  expect(await screen.findByText(/บันทึกไม่สำเร็จ/)).toBeInTheDocument();
  press("บันทึกร่าง");
  expect(await screen.findByText(/บันทึกร่างแล้ว/)).toBeInTheDocument();
  const [first, second] = vi.mocked(saveAnnouncement).mock.calls;
  expect(second?.[0].id).toBe(first?.[0].id);
});

test("news has no day, time or place", async () => {
  show();
  fill();
  fireEvent.click(screen.getByRole("radio", { name: /ข่าวจาก HR/ }));
  expect(screen.queryByLabelText("วันที่")).toBeNull();
  type("รายละเอียด", "เปิดแล้ววันนี้");
  press("ลงประกาศ");
  await waitFor(() =>
    expect(saveAnnouncement).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "news",
        day: null,
        clock: null,
        place: "",
      }),
      true,
    ),
  );
});

test("nothing is published or left before the picture has arrived", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost");
  let arrive: (answer: { error: null }) => void = () => {};
  const upload = vi.fn(
    () => new Promise<{ error: null }>((resolve) => (arrive = resolve)),
  );
  vi.mocked(createClient).mockReturnValue({
    storage: { from: () => ({ upload }) },
  } as unknown as ReturnType<typeof createClient>);
  show(draft);
  fill();
  fireEvent.change(screen.getByLabelText("เลือกรูปกิจกรรม"), {
    target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
  });
  await waitFor(() => expect(upload).toHaveBeenCalled());
  for (const name of ["ลงประกาศ", "บันทึกร่าง", "แก้ไข", "ลบร่าง"]) {
    expect(screen.getByRole("button", { name })).toBeDisabled();
  }
  expect(screen.getByText(/รอรูปอัปโหลดเสร็จก่อน/)).toBeInTheDocument();
  fireEvent.submit(document.querySelector("form")!);
  expect(saveAnnouncement).not.toHaveBeenCalled();

  await act(async () => arrive({ error: null }));
  press("ลงประกาศ");
  expect(await screen.findByText(/ลงประกาศแล้ว/)).toBeInTheDocument();
  expect(saveAnnouncement).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ picture: expect.stringMatching(/\.jpg$/) }),
    true,
  );
  // The next one starts without it.
  expect(screen.getByLabelText("เลือกรูปกิจกรรม")).toBeInTheDocument();
});

test("warns that Staff see the old time crossed out", () => {
  show(live);
  press("แก้ไข");
  expect(screen.queryByText(/เวลาเดิมขีดฆ่า/)).toBeNull();
  type("เวลา", "18:00");
  expect(screen.getByText(/เวลาเดิมขีดฆ่า/)).toBeInTheDocument();
  expect(screen.getByText("17.00").tagName).toBe("S");
  expect(screen.queryByRole("button", { name: "บันทึกร่าง" })).toBeNull();
});

test("what Staff see never turns into a draft when a change is refused", () => {
  show(live);
  press("แก้ไข");
  type("สถานที่", "");
  press("ลงฉบับที่แก้");
  expect(screen.getByText(/Staff ยังเห็นฉบับเดิม/)).toBeInTheDocument();
  expect(saveAnnouncement).not.toHaveBeenCalled();
});

test("asks before cancelling an event, and sends the reason", async () => {
  show(live);
  press("ยกเลิกกิจกรรม");
  expect(cancelAnnouncement).not.toHaveBeenCalled();
  type("เหตุผลที่ Staff จะเห็น (ไม่ใส่ก็ได้)", "ฝนตก");
  press("ยืนยันยกเลิกกิจกรรม");
  expect(
    await screen.findByText(/Staff เห็นว่ากิจกรรมนี้ยกเลิก/),
  ).toBeInTheDocument();
  expect(cancelAnnouncement).toHaveBeenCalledWith(live.id, "ฝนตก");
});

test("asks before deleting a draft", async () => {
  const confirm = vi.fn(() => false);
  vi.stubGlobal("confirm", confirm);
  show(draft);
  press("ลบร่าง");
  expect(deleteAnnouncement).not.toHaveBeenCalled();
  confirm.mockReturnValue(true);
  press("ลบร่าง");
  expect(await screen.findByText("ลบร่างแล้ว")).toBeInTheDocument();
  expect(deleteAnnouncement).toHaveBeenCalledWith(draft.id);
});

test("a cancelled event cannot be changed", () => {
  show({ ...live, cancelled: true });
  expect(screen.getByText("ยกเลิกแล้ว")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "แก้ไข" })).toBeNull();
});
