"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { surveyInput, type SurveyInput } from "@/lib/surveys/schema";

const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการแบบสอบถาม",
  "55000": "มีคนตอบแล้ว จึงแก้คำถามไม่ได้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
  "55006": "รอบนี้แสดงผลสรุปแล้ว จึงเปลี่ยนวันไม่ได้ เพื่อไม่ให้เดาคำตอบของใครได้",
  P0002: "ไม่พบแบบสอบถามนี้",
};

/** Returns an error message to show, or redirects to the list when saved. */
export async function saveSurvey(id: string | null, input: SurveyInput) {
  const parsed = surveyInput.safeParse(input);
  if (!parsed.success) return "ข้อมูลไม่ครบหรือไม่ถูกต้อง ตรวจแล้วลองอีกครั้ง";

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_survey", {
    survey_id: id,
    opens_on: parsed.data.opensOn,
    closes_on: parsed.data.closesOn,
    closes_at: parsed.data.closesAt,
    questions: parsed.data.questions,
  });
  if (error?.code === "23P01") {
    return `วันของรอบนี้ซ้อนกับรอบที่ ${error.details} Staff จะตอบได้แค่รอบเดียว เปลี่ยนวันแล้วลองอีกครั้ง`;
  }
  if (error) return messages[error.code] ?? "บันทึกไม่สำเร็จ ลองอีกครั้ง";

  revalidatePath("/care/admin/surveys");
  redirect("/care/admin/surveys?saved=1");
}
