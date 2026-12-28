import { expect, test } from "vitest";
import { FileProblem, readStaffFile } from "./import";

const departments = ["Workshop", "Stage", "HR"];
const csv = (text: string | Uint8Array<ArrayBuffer>, name = "staff.csv") =>
  readStaffFile(new File([text], name), departments);
const messages = ({ wrong }: Awaited<ReturnType<typeof csv>>) =>
  wrong.map(({ number, problems }) => [
    number,
    ...problems.map(({ message }) => message),
  ]);

test("reads what HR writes, whatever the columns are called", async () => {
  const { rows, wrong } = await csv(
    "\ufeffลำดับ,ชื่อ,นามสกุล,ชื่อเล่น,รหัสนิสิต,ฝ่าย,ชั้นปี\n" +
      "1,สมมติ,ทดสอบ,มด ,680 000 0001,Stage,ปี 2\n",
  );
  expect(wrong).toEqual([]);
  expect(rows).toEqual([
    {
      number: 2,
      person: {
        student_id: "6800000001",
        email: "",
        full_name: "สมมติ ทดสอบ",
        nickname: "มด",
        department: "Stage",
        faculty: "",
        major: "",
        year: "2",
        favorite_foods: "",
      },
    },
  ]);
});

test("a student email is enough to know the student ID", async () => {
  const { rows } = await csv(
    "Email\n6800000001@student.chula.ac.th\nSomeone@Gmail.com",
  );
  expect(rows.map(({ person }) => [person.student_id, person.email])).toEqual([
    ["6800000001", "6800000001@student.chula.ac.th"],
    ["", "someone@gmail.com"],
  ]);
});

test("the food can be in one column or in five", async () => {
  const one = await csv(
    'รหัสนิสิต,ของที่ชอบกิน\n6800000001,"ชาไทย,ส้มตำ , ชาไทย"\n6800000002,"a,b,c,d,e,f"',
  );
  expect(one.rows[0]!.person.favorite_foods).toBe("ชาไทย, ส้มตำ");
  expect(messages(one)).toEqual([[3, "ใส่ได้ไม่เกิน 5 อย่าง"]]);

  const five = await csv(
    "รหัสนิสิต,อาหารที่ชอบ 1,อาหารที่ชอบ 2,อาหารที่ชอบ 3\n6800000001,ชาไทย,,ส้มตำ",
  );
  expect(five.rows[0]!.person.favorite_foods).toBe("ชาไทย, ส้มตำ");
});

test("tells what is wrong with each row, by its number in the file", async () => {
  const read = await csv(
    [
      "รหัสนิสิต,อีเมล,ฝ่าย,ชั้นปี",
      "123,,,",
      "",
      "6.8E+09,,,",
      ",,Stage,",
      "6800000001,jane@gmail,,",
      "6800000002,,Workshp,",
      "6800000003,,,สอง",
      "6800000004,6800000005@student.chula.ac.th,,",
      "6800000006,,HR,",
    ].join("\n"),
  );
  expect(messages(read)).toEqual([
    [2, "รหัสนิสิตต้องมี 10 หลัก"],
    [4, "Excel ย่อรหัสจนเลขหาย ตั้งคอลัมน์เป็นข้อความ แล้วใส่รหัสใหม่"],
    [5, "ต้องมีรหัสนิสิตหรืออีเมล ไม่อย่างนั้นจะเข้าสู่ระบบไม่ได้"],
    [6, "อีเมลไม่ครบ"],
    [7, "ไม่มีฝ่ายนี้ หมายถึง Workshop หรือเปล่า"],
    [8, "ชั้นปีต้องเป็นเลข 1 ถึง 9"],
    [9, "อีเมลนิสิตกับรหัสนิสิตเป็นคนละเลข"],
  ]);
  expect(read.rows.map(({ number }) => number)).toEqual([10]);
});

test("someone who is there twice is wrong twice", async () => {
  const read = await csv(
    "รหัสนิสิต,ชื่อเล่น\n6800000001,ก\n6800000002,ข\n6800000001,ค",
  );
  expect(messages(read)).toEqual([
    [2, "รหัสนิสิตซ้ำกับแถว 4"],
    [4, "รหัสนิสิตซ้ำกับแถว 2"],
  ]);
  expect(read.rows).toHaveLength(1);
});

test.each([
  ["", "staff.csv", "ไฟล์นี้ว่าง"],
  ["ชื่อเล่น\nก", "staff.csv", "ไม่เจอหัวคอลัมน์รหัสนิสิตหรืออีเมล"],
  ["รหัสนิสิต\n", "staff.csv", "ยังไม่มีรายชื่อ"],
  ["รหัสนิสิต", "staff.pdf", "ใช้ได้เฉพาะไฟล์"],
  ["not a spreadsheet", "staff.xlsx", "เปิดไฟล์นี้ไม่ได้"],
  // Thai as Excel saves it without UTF-8.
  [new Uint8Array([0xc3, 0xcb, 0xd1, 0xca]), "staff.csv", "อ่านไม่ออก"],
])("refuses a file it cannot use (%#)", async (content, name, message) => {
  const reading = csv(content, name);
  await expect(reading).rejects.toThrow(FileProblem);
  await expect(reading).rejects.toThrow(message);
});
