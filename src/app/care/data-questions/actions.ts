"use server";

import { revalidatePath } from "next/cache";
import { type QuestionInput, questionInput } from "@/lib/data-questions/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const invalid = "คำถามว่างหรือยาวเกินไป แก้แล้วลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": invalid,
  "42501": signedOut,
  "54000": "คุณมีคำถามที่รอคำตอบอยู่ 5 ข้อแล้ว รอแอดมินตอบก่อนนะ",
};

/** Returns an error message to show, or nothing when the question was sent. */
export async function askDataQuestion(input: QuestionInput) {
  const parsed = questionInput.safeParse(input);
  if (!parsed.success) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.rpc("ask_data_question", {
    question_id: parsed.data.id,
    question: parsed.data.question,
  });
  if (error) return messages[error.code] ?? "ระบบขัดข้อง คำถามยังอยู่ครบในหน้านี้";

  revalidatePath("/care/data-questions");
}
