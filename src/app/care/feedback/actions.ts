"use server";

import { type FeedbackInput, feedbackInput } from "@/lib/feedback/schema";
import { createAnonymousClient } from "@/lib/supabase/anonymous";

const invalid = "ข้อความว่างหรือยาวเกินไป แก้แล้วลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": invalid,
  "42501": "เปิดหน้านี้ไว้นานเกินไป คัดลอกข้อความเก็บไว้ แล้วโหลดหน้าใหม่",
};

/**
 * Returns an error message to show, or nothing when the message was sent.
 * Never read the session here, and never log anything: the request must not
 * show who sent the message (see README, Privacy and Security).
 */
export async function submitFeedback(input: FeedbackInput) {
  const parsed = feedbackInput.safeParse(input);
  if (!parsed.success) return invalid;

  const { pass, id, message, category, topic } = parsed.data;
  const { error } = await createAnonymousClient().rpc("submit_feedback", {
    pass,
    feedback_id: id,
    message,
    category: category ?? null,
    topic: topic ?? null,
  });
  if (error) return messages[error.code] ?? "ระบบขัดข้อง ข้อความยังอยู่ครบในหน้านี้";
}
