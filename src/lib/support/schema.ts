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
  { id: "line", label: "LINE" },
  { id: "instagram", label: "IG" },
] as const;

/** Mirrors the checks in the request_support database function. */
export const supportInput = z.object({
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
    .min(1, "ใส่ LINE ID หรือชื่อ IG ให้ HR ติดต่อกลับได้")
    .max(MAX_CONTACT),
  details: z.string().trim().max(MAX_DETAILS),
});

export type SupportInput = z.infer<typeof supportInput>;
/** What the form holds before every choice is made. */
export type SupportDraft = Partial<SupportInput>;

/** What HR can do with a request. Mirrors update_support_request. */
export const supportStep = z.object({
  id: z.uuid(),
  step: z.enum(["take", "contacted", "waiting", "close"]),
});

export type SupportStep = z.infer<typeof supportStep>;
