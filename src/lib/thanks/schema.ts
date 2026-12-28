import { z } from "zod";

export const MAX_MESSAGE = 500;

export const reasons = [
  { id: "uncomfortable", label: "ทำให้ไม่สบายใจ" },
  { id: "abusive", label: "หยาบคายหรือคุกคาม" },
  { id: "private", label: "เปิดเผยข้อมูลส่วนตัว" },
  { id: "other", label: "เรื่องอื่น" },
] as const;

const reason = z.enum(reasons.map(({ id }) => id));

export type Reason = z.infer<typeof reason>;

/** Mirrors the checks in the private.add_thanks database function. */
export const thanksInput = z.object({
  /** From feedback_pass. The same for everyone that day. */
  pass: z.uuid(),
  id: z.uuid(),
  to: z.guid(),
  message: z.string().trim().min(1).max(MAX_MESSAGE),
  /** Whether to show the sender's name. */
  signed: z.boolean(),
});

export type ThanksInput = z.infer<typeof thanksInput>;

export const thanksReport = z.object({ id: z.guid(), reason });

export type ThanksReport = z.infer<typeof thanksReport>;

export const thanksReview = z.object({
  id: z.guid(),
  decision: z.enum(["hidden", "cleared"]),
});

export type ThanksReview = z.infer<typeof thanksReview>;

export const person = z.object({
  id: z.guid(),
  name: z.string(),
  department: z.string().nullable(),
  is_me: z.boolean(),
});

export type Person = z.infer<typeof person>;

export const receivedThanks = z.object({
  id: z.guid(),
  /** Empty while a reported message waits for an admin. */
  message: z.string().nullable(),
  sender_name: z.string().nullable(),
  status: z.enum(["new", "reported", "cleared"]),
});

export type ReceivedThanks = z.infer<typeof receivedThanks>;

export const reportedThanks = z.object({
  id: z.guid(),
  message: z.string(),
  reason,
  status: z.enum(["waiting", "hidden", "cleared"]),
});

export type ReportedThanks = z.infer<typeof reportedThanks>;
