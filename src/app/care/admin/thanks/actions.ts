"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type ThanksReview, thanksReview } from "@/lib/thanks/schema";

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการคำขอบคุณ",
  P0002: "ไม่พบข้อความนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Returns an error message to show, or nothing when the decision was saved. */
export async function reviewThanks(input: ThanksReview) {
  const parsed = thanksReview.safeParse(input);
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_thanks", {
    thanks_id: parsed.data.id,
    decision: parsed.data.decision,
  });
  if (error) return messages[error.code] ?? failed;

  revalidatePath("/care/admin/thanks");
}
