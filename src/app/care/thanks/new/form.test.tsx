import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { Person } from "@/lib/thanks/schema";
import { redrawPicture } from "@/lib/thanks/picture";
import { sendThanks, takeBackUnnamedThanks } from "../actions";
import { SentThanks } from "../sent/list";
import { ThanksForm } from "./form";

vi.mock("../actions", () => ({
  sendThanks: vi.fn(),
  takeBackUnnamedThanks: vi.fn(),
}));
// jsdom cannot draw.
vi.mock("@/lib/thanks/picture", () => ({ redrawPicture: vi.fn() }));

const pass = "00000000-0000-4000-8000-000000000000";
const people: Person[] = ["ต้นข้าว", "ข้าวฟ่าง", "บีม"].map((name, index) => ({
  id: `00000000-0000-4000-8000-00000000000${index + 1}`,
  name,
  department: index === 2 ? "Stage" : "Workshop",
  is_me: false,
  detail: null,
}));
const departments = ["Event", "Workshop", "Stage"];
const show = (myName?: string, everyone = people) =>
  render(
    <ThanksForm
      account="me"
      pass={pass}
      myName={myName}
      people={everyone}
      departments={departments}
    />,
  );
const tick = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("checkbox", { name }));
/** Opens the list of departments, ticks some and closes it again. */
const pick = (...names: string[]) => {
  press(/^เลือกฝ่าย/);
  for (const name of names) tick(name);
  press("เลือกฝ่ายเสร็จแล้ว");
};
const name = (department: string, value: string) =>
  fireEvent.change(screen.getByLabelText(`ชื่อเล่นคนในฝ่าย ${department}`), {
    target: { value },
  });
const copiesSent = () =>
  vi.mocked(sendThanks).mock.calls[0]![0].copies.map(({ to }) => to);
const write = (value: string) =>
  fireEvent.change(screen.getByLabelText("ข้อความ"), { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.mocked(sendThanks)
    .mockReset()
    .mockImplementation(async ({ copies }) => ({
      reached: copies.map(({ to }) => to),
    }));
  localStorage.clear();
});

test("sends a signed message to the chosen person", async () => {
  show("มะปราง");
  pick("Stage");
  name("Stage", "บีม");
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  const heading = await screen.findByRole("heading", {
    name: "ส่งถึง บีม แล้ว",
  });
  await waitFor(() => expect(heading).toHaveFocus());
  expect(sendThanks).toHaveBeenCalledWith({
    pass,
    key: expect.any(String),
    copies: [{ id: expect.any(String), to: people[2]!.id }],
    message: "ขอบคุณนะ",
    signed: true,
  });
  // The server knows who sent this one.
  expect(localStorage).toHaveLength(0);
});

test("does not send to a name nobody has, and suggests who it could be", async () => {
  show("มะปราง");
  write("ขอบคุณนะ");
  pick("Stage");
  name("Stage", "ต้นข้าว");
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/ไม่มีชื่อ “ต้นข้าว” ในฝ่ายนี้/)).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
  // They are in another department, which opens.
  tick("ต้นข้าว (Workshop)");
  expect(
    screen.getByRole("button", { name: "เลือกฝ่าย Workshop, Stage" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "ต้นข้าว" })).toBeChecked();
  expect(screen.getByLabelText("ข้อความ")).toHaveValue("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  await screen.findByRole("heading", { name: "ส่งถึง ต้นข้าว แล้ว" });
});

test("asks which one is meant when people share a name", async () => {
  const twins = people.map((person, index) =>
    index < 2 ? { ...person, name: "ต้นข้าว", detail: `ปี ${index + 1}` } : person,
  );
  show("มะปราง", twins);
  write("ขอบคุณนะ");
  pick("Workshop");
  name("Workshop", "ต้นข้าว");
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/มีหลายคนชื่อนี้/)).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
  tick("ต้นข้าว (ปี 2)");
  press("ส่งคำขอบคุณ");
  await screen.findByRole("heading", { name: "ส่งถึง ต้นข้าว แล้ว" });
  expect(copiesSent()).toEqual([people[1]!.id]);
});

test("says when nobody in a department can be reached", () => {
  show("มะปราง");
  pick("Event");
  expect(screen.getByText(/ยังส่งถึงฝ่ายนี้ไม่ได้/)).toBeInTheDocument();
});

test("asks for what is missing", () => {
  show("มะปราง");
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/เลือกคนรับอย่างน้อย 1 คน/)).toBeInTheDocument();
  expect(screen.getByText(/พิมพ์ข้อความ หรือแนบ/)).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
});

test("sends the same message again with the same ID, without a name", async () => {
  vi.mocked(sendThanks).mockRejectedValueOnce(new Error("offline"));
  show("มะปราง");
  pick("Stage");
  name("Stage", "บีม");
  write("ขอบคุณนะ");
  fireEvent.click(screen.getByRole("radio", { name: "ไม่ระบุชื่อ" }));
  press("ส่งคำขอบคุณ");
  expect(await screen.findByText(/เน็ตหลุด/)).toBeInTheDocument();
  fireEvent.click(await screen.findByRole("button", { name: "ส่งอีกครั้ง" }));
  await screen.findByRole("heading", { name: "ส่งถึง บีม แล้ว" });
  const [first, second] = vi
    .mocked(sendThanks)
    .mock.calls.map(([input]) => input);
  expect(first).toEqual(second);
  expect(second).toMatchObject({ signed: false });
});

test("sends a picture and a cleaned song link without words", async () => {
  vi.mocked(redrawPicture).mockResolvedValue("/9j/");
  show("มะปราง");
  pick("Stage");
  name("Stage", "บีม");
  fireEvent.change(screen.getByLabelText("แนบรูป"), {
    target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
  });
  expect(await screen.findByAltText("รูปที่เลือก")).toBeInTheDocument();
  const song = screen.getByLabelText("แนบเพลง");
  fireEvent.change(song, { target: { value: "https://example.com" } });
  press("ส่งคำขอบคุณ");
  expect(screen.getByText(/ใช้ลิงก์เต็มของเพลง/)).toBeInTheDocument();
  expect(sendThanks).not.toHaveBeenCalled();
  fireEvent.change(song, {
    target: { value: "https://youtu.be/abcdefghi-_?si=me" },
  });
  press("ส่งคำขอบคุณ");
  await screen.findByRole("heading", { name: "ส่งถึง บีม แล้ว" });
  expect(vi.mocked(sendThanks).mock.calls[0]![0]).toMatchObject({
    message: "",
    picture: "/9j/",
    song: "https://www.youtube.com/watch?v=abcdefghi-_",
  });
});

test("only this browser can take back a message without a name", async () => {
  const { unmount } = show();
  pick("Stage");
  name("Stage", "บีม");
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณ");
  await screen.findByText(/จากเบราว์เซอร์นี้เท่านั้น/);
  const { key, copies } = vi.mocked(sendThanks).mock.calls[0]![0];
  unmount();

  const other = render(<SentThanks account="someone else" signed={[]} />);
  expect(screen.queryByText("ขอบคุณนะ")).not.toBeInTheDocument();
  other.unmount();

  render(<SentThanks account="me" signed={[]} />);
  expect(screen.getByText("ขอบคุณนะ")).toBeInTheDocument();
  press("ดึงกลับ ข้อความถึง บีม");
  expect(takeBackUnnamedThanks).not.toHaveBeenCalled();
  press("ดึงกลับเลย");
  expect(await screen.findByText("ดึงข้อความกลับแล้ว")).toBeInTheDocument();
  expect(takeBackUnnamedThanks).toHaveBeenCalledWith({
    id: copies[0]!.id,
    key,
  });
  expect(screen.queryByText("ขอบคุณนะ")).not.toBeInTheDocument();
  expect(localStorage).toHaveLength(0);
});

test("offers no signature to someone without a name in the list", () => {
  show();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  expect(screen.getByRole("radio", { name: "ไม่ระบุชื่อ" })).toBeChecked();
});

test("sends to a few people from more than one department", async () => {
  show("มะปราง");
  pick("Workshop", "Stage");
  name("Workshop", "ต้นข้าว");
  press("เพิ่มอีกคน");
  name("Workshop", "ข้าวฟ่าง");
  name("Stage", "บีม");
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณถึง 3 คน");
  await screen.findByRole("heading", {
    name: "ส่งถึง ทุกฝ่าย (3 คน) แล้ว",
  });
  expect(copiesSent()).toEqual(people.map(({ id }) => id));
  expect(screen.getByText(/ไม่เห็นว่าคุณส่งถึงใครอีก/)).toBeInTheDocument();
});

test("sends to a whole department, and drops it when it is unticked", async () => {
  show("มะปราง");
  pick("Workshop");
  tick(/ทุกคนในฝ่ายนี้/);
  pick("Workshop");
  expect(screen.getByRole("button", { name: "ส่งคำขอบคุณ" })).toBeVisible();
  pick("Workshop");
  tick(/ทุกคนในฝ่ายนี้/);
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณถึง 2 คน");
  await screen.findByRole("heading", {
    name: "ส่งถึง ทั้งฝ่าย Workshop (2 คน) แล้ว",
  });
  expect(copiesSent()).toEqual([people[0]!.id, people[1]!.id]);
});

test("sends to everyone, and can leave a department out", async () => {
  show("มะปราง");
  pick("ทุกฝ่าย");
  expect(screen.getByText(/ทุกฝ่าย \(3 คน\)/)).toBeInTheDocument();
  expect(screen.queryByText(/ทุกคนในฝ่ายนี้/)).toBeNull();
  pick("Stage");
  expect(
    screen.getByRole("button", { name: "เลือกฝ่าย Event, Workshop" }),
  ).toBeInTheDocument();
  // Closed, the list is out of the way.
  expect(screen.queryByRole("checkbox", { name: "ทุกฝ่าย" })).toBeNull();
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณถึง 2 คน");
  await screen.findByRole("heading", { name: /ทั้งฝ่าย Workshop/ });
  expect(copiesSent()).not.toContain(people[2]!.id);
});

test("says who could not get it", async () => {
  vi.mocked(sendThanks).mockResolvedValueOnce({ reached: [people[0]!.id] });
  show("มะปราง");
  pick("ทุกฝ่าย");
  write("ขอบคุณนะ");
  press("ส่งคำขอบคุณถึง 3 คน");
  await screen.findByRole("heading", { name: "ส่งถึง ต้นข้าว แล้ว" });
  expect(screen.getByText(/ไม่ได้ส่งถึง ข้าวฟ่าง, บีม/)).toBeInTheDocument();
});
