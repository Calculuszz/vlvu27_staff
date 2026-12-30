import { expect, test } from "vitest";
import { notification, whenOf, wordsOf } from "./schema";

const id = "00000000-0000-4000-8000-000000000001";
const row = {
  id,
  my_role: null,
  partner_alias: null,
  title: null,
  week_no: null,
  new_messages: null,
  is_open: null,
  is_unread: true,
  // 09.00 in Thailand.
  happened_at: "2027-01-11T02:00:00+00:00",
};
const chat = notification.parse({
  ...row,
  kind: "chat",
  my_role: "buddy",
  new_messages: 2,
});
const mission = notification.parse({
  ...row,
  kind: "mission",
  title: "กินข้าวด้วยกันหนึ่งมื้อ",
  week_no: 3,
  happened_at: "2027-01-10T17:00:00+00:00",
});
const letter = notification.parse({ ...row, kind: "letter", is_open: false });

test("each kind says what it is and leads to its page", () => {
  expect(wordsOf(chat)).toMatchObject({
    title: "Budder ของคุณทักมา",
    detail: "มีข้อความใหม่ 2 ข้อความ",
    href: `/buddy/messages?chat=${id}`,
  });
  expect(wordsOf({ ...chat, is_unread: false }).detail).toBe("อ่านแล้ว");
  expect(wordsOf(mission)).toMatchObject({
    title: "ภารกิจสัปดาห์ที่ 3 มาแล้ว",
    detail: "กินข้าวด้วยกันหนึ่งมื้อ",
    href: `/buddy/missions?mission=${id}`,
  });
  expect(wordsOf(letter)).toMatchObject({
    detail: "ยังไม่ได้เปิดซอง",
    href: `/buddy/messages/letters/${id}`,
  });
});

test.each([
  [chat, "2027-01-11T02:00:30Z", "เมื่อสักครู่"],
  [chat, "2027-01-11T02:10:00Z", "10 นาทีที่แล้ว"],
  [chat, "2027-01-11T05:00:00Z", "09.00 น."],
  [chat, "2027-01-11T17:00:00Z", "จันทร์ 11 ม.ค."],
  [mission, "2027-01-11T02:10:00Z", "วันนี้"],
  [mission, "2027-01-12T02:10:00Z", "จันทร์ 11 ม.ค."],
])("says when it was, case %#", (item, now, expected) => {
  expect(whenOf(item, new Date(now))).toBe(expected);
});
