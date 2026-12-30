import { z } from "zod";
import { missionsHref } from "@/lib/missions/mine";
import { partnerRole } from "@/lib/messages/schema";
import { bangkokDay, clock, dayName } from "@/lib/support/days";

const base = z.object({
  /** Of the chat, the mission or the letter. */
  id: z.guid(),
  is_unread: z.boolean(),
  happened_at: z.string(),
});

/** Never what a message or a letter says, nor the real name of the partner. */
export const notification = z.discriminatedUnion("kind", [
  base.extend({
    kind: z.literal("chat"),
    my_role: z.enum(["buddy", "budder"]),
    partner_alias: z.string().nullable(),
    new_messages: z.number(),
  }),
  base.extend({
    kind: z.literal("mission"),
    title: z.string(),
    week_no: z.number().nullable(),
  }),
  base.extend({ kind: z.literal("letter"), is_open: z.boolean() }),
]);

export type Notification = z.infer<typeof notification>;

/** What the list and the slip say about it. */
export function wordsOf(item: Notification) {
  switch (item.kind) {
    case "chat":
      return {
        title: `${item.partner_alias ?? partnerRole(item.my_role)}ทักมา`,
        detail: item.is_unread
          ? `มีข้อความใหม่ ${item.new_messages} ข้อความ`
          : "อ่านแล้ว",
        invitation: "แตะเพื่ออ่านข้อความ",
        href: `/buddy/messages?chat=${item.id}` as const,
      };
    case "mission":
      return {
        title: item.week_no
          ? `ภารกิจสัปดาห์ที่ ${item.week_no} มาแล้ว`
          : "ภารกิจพิเศษมาแล้ว",
        detail: item.title,
        invitation: "แตะเพื่อดูภารกิจ",
        href: missionsHref({ mission: item.id }),
      };
    case "letter":
      return {
        title: "มีจดหมายลับถึงคุณ",
        detail: item.is_open ? "เปิดซองแล้ว" : "ยังไม่ได้เปิดซอง",
        invitation: "แตะเพื่อเปิดซอง",
        href: `/buddy/messages/letters/${item.id}` as const,
      };
  }
}

const MINUTE = 60 * 1000;

/** "10 นาทีที่แล้ว", "09.00 น." or "จันทร์ 4 ม.ค." */
export function whenOf({ kind, happened_at }: Notification, now: Date) {
  const day = bangkokDay(happened_at);
  if (day !== bangkokDay(now)) return dayName(day);
  // A mission opens on a day, without a clock.
  if (kind === "mission") return "วันนี้";
  const minutes = Math.floor(
    (now.getTime() - Date.parse(happened_at)) / MINUTE,
  );
  if (minutes < 1) return "เมื่อสักครู่";
  return minutes < 60 ? `${minutes} นาทีที่แล้ว` : `${clock(happened_at)} น.`;
}
