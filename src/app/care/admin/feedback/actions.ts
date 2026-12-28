"use server";

import { revalidatePath } from "next/cache";
import { feedbackReview, type FeedbackReview } from "@/lib/feedback/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการความเห็น",
  P0002: "ไม่พบความเห็นนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Returns an error message to show, or nothing when the review was saved. */
export async function reviewFeedback(input: FeedbackReview) {
  const parsed = feedbackReview.safeParse(input);
  if (!parsed.success) return failed;

  const { id, category, topic, status } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_feedback", {
    feedback_id: id,
    category,
    topic,
    status,
  });
  if (error) return messages[error.code] ?? failed;

  revalidatePath("/care/admin/feedback");
}
