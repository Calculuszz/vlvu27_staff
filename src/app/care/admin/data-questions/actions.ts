"use server";

import { revalidatePath } from "next/cache";
import { type AnswerInput, answerInput } from "@/lib/data-questions/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "ส่งคำตอบไม่สำเร็จ ลองอีกครั้ง";
const invalid = "คำตอบว่างหรือยาวเกินไป แก้แล้วลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": invalid,
  "42501": "บัญชีนี้ไม่มีสิทธิ์ตอบคำถาม",
  P0002: "ไม่พบคำถามนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Returns an error message to show, or nothing when the answer was sent. */
export async function answerDataQuestion(input: AnswerInput) {
  const parsed = answerInput.safeParse(input);
  if (!parsed.success) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.rpc("answer_data_question", {
    question_id: parsed.data.id,
    answer: parsed.data.answer,
  });
  if (error) return messages[error.code] ?? failed;

  revalidatePath("/care/admin/data-questions");
}
