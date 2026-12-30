import { z } from "zod";
import { bangkokDay, shortDay } from "@/lib/support/days";

export const MAX_HINT = 200;

/** One for each week, and easier to guess from every time. */
export const questions = [
  { question: "ที่ที่เจอเราได้บ่อย", example: "เช่น โต๊ะริมหน้าต่างชั้นสอง" },
  { question: "ของที่ติดตัวเราตลอด", example: "เช่น ร่มสีเหลือง ถึงฝนจะไม่ตก" },
  { question: "เรื่องที่เพื่อนชอบแซวเรา", example: "เช่น หลับในรถได้ทุกคัน" },
  {
    question: "ใบ้ให้ใกล้ที่สุด แต่ยังไม่บอกชื่อ",
    example: "เช่น ป้ายชื่อเราเคยติดกลับหัวทั้งวัน",
  },
];

/** Which of the four it is, from 1. */
export const hintNumber = z.number().int().min(1).max(questions.length);

/** A hint of the partner. */
export const partnerHint = z.object({
  number: hintNumber,
  /** The day it comes, as "2027-01-11". */
  opens_on: z.iso.date(),
  /**
   * `locked`: its day has not come. `empty`: the partner has not written it.
   * `new`: waits in its envelope. Only `read` has a body.
   */
  state: z.enum(["locked", "empty", "new", "read"]),
  body: z.string().nullable(),
});
export type PartnerHint = z.infer<typeof partnerHint>;

/** A hint of the visitor. One that was sent can no longer be changed. */
export const myHint = z.object({
  number: hintNumber,
  body: z.string().nullable(),
  sent: z.boolean(),
});
export type MyHint = z.infer<typeof myHint>;

/** Mirrors the checks in the public.save_hints database function. */
export const hintsInput = z
  .array(
    z
      .string()
      .trim()
      // Postgres counts an emoji once.
      .refine((text) => [...text].length <= MAX_HINT),
  )
  .length(questions.length);

/** The one to show first: what waits, or else the last one that came. */
export const latestHint = (hints: PartnerHint[]) =>
  hints.findLast(({ state }) => state === "new") ??
  hints.findLast(({ state }) => state !== "locked") ??
  hints[0];

const DAY = 24 * 60 * 60 * 1000;

/** "พรุ่งนี้", "จันทร์หน้า" or "25 ม.ค.": when a hint comes that is still locked. */
export function opensWhen(opensOn: string, now = new Date()) {
  const day = new Date(opensOn);
  const left = (day.getTime() - Date.parse(bangkokDay(now))) / DAY;
  if (left === 1) return "พรุ่งนี้";
  if (left <= 7 && day.getUTCDay() === 1) return "จันทร์หน้า";
  return shortDay(opensOn);
}
