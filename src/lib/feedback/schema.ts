import { z } from "zod";

export const MAX_MESSAGE = 1000;
export const MAX_TOPIC = 40;

export const categories = [
  { id: "work", label: "งานและเวลา" },
  { id: "people", label: "คนในทีม" },
  { id: "place", label: "สถานที่" },
  { id: "other", label: "เรื่องอื่น" },
] as const;

export type Category = (typeof categories)[number]["id"];

/** How far the admins have got with a message, in the order the list shows. */
export const statuses = [
  { id: "new", label: "ยังไม่อ่าน" },
  { id: "considering", label: "กำลังพิจารณา" },
  { id: "done", label: "ปรับปรุงแล้ว" },
] as const;

const category = z.enum(categories.map(({ id }) => id));
/** The sender's own heading, only for the "other" category. */
const topic = z.string().trim().max(MAX_TOPIC);

/** Mirrors the checks in the submit_feedback database function. */
export const feedbackInput = z.object({
  /** From getFeedbackPass. The same for everyone that day. */
  pass: z.uuid(),
  id: z.uuid(),
  message: z.string().trim().min(1).max(MAX_MESSAGE),
  category: category.optional(),
  topic: topic.optional(),
});

export type FeedbackInput = z.infer<typeof feedbackInput>;

/** Mirrors the checks in the review_feedback database function. */
export const feedbackReview = z.object({
  id: z.guid(),
  category: category.nullable(),
  topic: topic.nullable(),
  status: z.enum(statuses.map(({ id }) => id)),
});

export type FeedbackReview = z.infer<typeof feedbackReview>;

export const feedbackItem = feedbackReview.extend({ message: z.string() });

export type FeedbackItem = z.infer<typeof feedbackItem>;
