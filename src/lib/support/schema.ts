import { z } from "zod";

export const MAX_CONTACT = 100;
export const MAX_DETAILS = 1000;

export const topics = [
  { id: "project", label: "งานโครงการ" },
  { id: "study", label: "การเรียน" },
  { id: "relationship", label: "ความสัมพันธ์" },
  { id: "mind", label: "สุขภาพใจ" },
  { id: "unsure", label: "ยังบอกไม่ถูก" },
] as const;

export const channels = [
  { id: "phone", label: "โทร" },
  { id: "line", label: "LINE" },
  { id: "meet", label: "นัดเจอ" },
] as const;

/** Turns "+66 81-234 5678" into "0812345678". */
const plainNumber = (value: string) =>
  value.replace(/[\s().-]/g, "").replace(/^\+66/, "0");

/** Mirrors the checks in the request_support database function. */
export const supportInput = z
  .object({
    topic: z.enum(
      topics.map(({ id }) => id),
      "เลือกหนึ่งเรื่อง หรือเลือก ยังบอกไม่ถูก",
    ),
    channel: z.enum(
      channels.map(({ id }) => id),
      "เลือกทางที่สะดวกหนึ่งทาง",
    ),
    contact: z
      .string()
      .trim()
      .min(1, "ใส่เบอร์หรือ LINE ID ให้ HR ติดต่อกลับได้")
      .max(MAX_CONTACT),
    details: z.string().trim().max(MAX_DETAILS),
  })
  .refine(
    ({ channel, contact }) =>
      channel !== "phone" || /^0\d{9}$/.test(plainNumber(contact)),
    {
      path: ["contact"],
      error: "เบอร์ไม่ครบ 10 หลัก HR จะโทรหาไม่ได้",
      // Zod would skip this while another field is wrong, and the form shows
      // everything at once.
      when: ({ issues }) => !issues.some(({ path }) => path?.[0] === "contact"),
    },
  )
  .transform((input) =>
    input.channel === "phone"
      ? { ...input, contact: plainNumber(input.contact) }
      : input,
  );

export type SupportInput = z.infer<typeof supportInput>;
/** What the form holds before every choice is made. */
export type SupportDraft = Partial<SupportInput>;
