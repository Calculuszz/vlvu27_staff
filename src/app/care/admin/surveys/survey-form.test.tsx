import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import type { SurveyInput } from "@/lib/surveys/schema";
import { saveSurvey } from "./actions";
import { SurveyForm } from "./survey-form";

vi.mock("./actions", () => ({ saveSurvey: vi.fn() }));
const upload = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ storage: { from: () => ({ upload }) } }),
}));

const empty: SurveyInput = {
  opensOn: "",
  closesOn: "",
  closesAt: "18:00",
  questions: [],
};

function show(initial = empty, locked = false) {
  render(
    <SurveyForm
      id={null}
      heading="รอบใหม่"
      summary=""
      initial={initial}
      locked={locked}
    />,
  );
}
function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(role: "button" | "radio" | "checkbox", name: string) {
  fireEvent.click(screen.getByRole(role, { name }));
}

beforeEach(() => vi.mocked(saveSurvey).mockReset());

test("saves the dates and questions", async () => {
  show();
  type("วันเปิด", "2027-01-04");
  type("วันปิด", "2027-01-15");
  click("button", "เพิ่มคำถาม");
  click("radio", "ตัวเลือก");
  type("คำถาม", "อะไรใช้แบตไปมากที่สุด");
  type("ตัวเลือกที่ 1", "งาน");
  type("ตัวเลือกที่ 2", "เรียน");
  click("checkbox", "เลือกได้หลายข้อ");
  click("checkbox", "บังคับตอบ");
  click("button", "บันทึกรอบ");

  await waitFor(() => expect(saveSurvey).toHaveBeenCalledOnce());
  expect(saveSurvey).toHaveBeenCalledWith(null, {
    opensOn: "2027-01-04",
    closesOn: "2027-01-15",
    closesAt: "18:00",
    questions: [
      {
        id: expect.any(String),
        type: "choice",
        prompt: "อะไรใช้แบตไปมากที่สุด",
        required: false,
        multiple: true,
        options: [
          { id: expect.any(String), label: "งาน" },
          { id: expect.any(String), label: "เรียน" },
        ],
      },
    ],
  });
});

test("explains what is missing and does not save", () => {
  show();
  type("วันเปิด", "2027-01-04");
  type("วันปิด", "2027-01-01");
  click("button", "เพิ่มคำถาม");
  click("radio", "รูปภาพ");
  click("button", "บันทึกรอบ");

  expect(screen.getByText("วันปิดต้องไม่มาก่อนวันเปิด")).toBeInTheDocument();
  expect(screen.getByText("กรอกคำถาม")).toBeInTheDocument();
  expect(screen.getAllByText("เลือกรูปภาพ")).toHaveLength(2);
  expect(saveSurvey).not.toHaveBeenCalled();
});

test("fills in the battery pictures", async () => {
  show({ ...empty, opensOn: "2027-01-04", closesOn: "2027-01-15" });
  click("button", "เพิ่มคำถาม");
  click("radio", "รูปภาพ");
  type("คำถาม", "วันนี้แบตเหลือเท่าไร");
  click("button", "ใช้ชุดรูปแบตเตอรี่ 5 ระดับ");
  click("button", "บันทึกรอบ");
  await waitFor(() => expect(saveSurvey).toHaveBeenCalledOnce());
});

test("allows three questions at most", () => {
  show();
  for (let i = 0; i < 3; i++) click("button", "เพิ่มคำถาม");
  expect(screen.getByRole("button", { name: "เพิ่มคำถาม" })).toBeDisabled();
});

test("locks the questions once someone has answered", () => {
  show(
    {
      ...empty,
      questions: [
        { id: "q", type: "text", prompt: "อยากบอกอะไรทีมไหม", required: false },
      ],
    },
    true,
  );
  expect(
    screen.queryByRole("button", { name: "แก้คำถามที่ 1" }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "เพิ่มคำถาม" })).toBeDisabled();
  expect(screen.getByLabelText("วันปิด")).toBeEnabled();
});

test("keeps what changed while pictures were uploading", async () => {
  const finish: (() => void)[] = [];
  upload.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish.push(() => resolve({ error: null }));
      }),
  );
  show({ ...empty, opensOn: "2027-01-04", closesOn: "2027-01-15" });
  click("button", "เพิ่มคำถาม");
  click("radio", "รูปภาพ");
  for (const n of [1, 2]) {
    fireEvent.change(screen.getByLabelText(`เลือกรูปของตัวเลือกที่ ${n}`), {
      target: { files: [new File(["x"], "x.png", { type: "image/png" })] },
    });
  }
  type("คำถาม", "วันนี้เป็นแบบไหน");
  type("คำบรรยายตัวเลือกที่ 1", "หนึ่ง");
  type("คำบรรยายตัวเลือกที่ 2", "สอง");
  await act(async () => finish.forEach((done) => done()));
  click("button", "บันทึกรอบ");

  await waitFor(() => expect(saveSurvey).toHaveBeenCalledOnce());
  expect(vi.mocked(saveSurvey).mock.calls[0]?.[1].questions[0]).toMatchObject({
    prompt: "วันนี้เป็นแบบไหน",
    options: [
      { label: "หนึ่ง", image: expect.stringMatching(/\.png$/) },
      { label: "สอง", image: expect.stringMatching(/\.png$/) },
    ],
  });
});
