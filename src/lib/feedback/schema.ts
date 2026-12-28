import { z } from "zod";

export const MAX_MESSAGE = 1000;

export const categories = [
  { id: "work", label: "งานและเวลา" },
  { id: "people", label: "คนในทีม" },
  { id: "place", label: "สถานที่" },
  { id: "other", label: "เรื่องอื่น" },
] as const;

export type Category = (typeof categories)[number]["id"];

/** Mirrors the checks in the submit_feedback database function. */
export const feedbackInput = z.object({
  /** From getFeedbackPass. The same for everyone that day. */
  pass: z.uuid(),
  id: z.uuid(),
  message: z.string().trim().min(1).max(MAX_MESSAGE),
  category: z.enum(categories.map(({ id }) => id)).optional(),
});

export type FeedbackInput = z.infer<typeof feedbackInput>;
