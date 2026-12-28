"use server";

import { signedOut } from "@/lib/staff/messages";
import { surveyAnswers, type SurveyAnswers } from "@/lib/surveys/answers";
import { createClient } from "@/lib/supabase/server";

const messages: Record<string, string> = {
  "22023": "คำตอบไม่ครบหรือไม่ถูกต้อง โหลดหน้านี้ใหม่แล้วลองอีกครั้ง",
  "23505": "รอบนี้ตอบไปแล้ว แต่ละรอบตอบได้ครั้งเดียว",
  "42501": signedOut,
  "55000": "รอบนี้ปิดรับคำตอบแล้ว",
};

/**
 * Returns an error message to show, or nothing when the answers were saved.
 * Never log the answers, or who sent them (see README, Privacy and Security).
 */
export async function submitMoodCheck(id: string, answers: SurveyAnswers) {
  const parsed = surveyAnswers.safeParse(answers);
  if (!parsed.success) return messages["22023"];

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_survey", {
    survey_id: id,
    answers: parsed.data,
  });
  if (error) return messages[error.code] ?? "ส่งไม่สำเร็จ ลองส่งอีกครั้ง";
}

export async function reminderShown(id: string) {
  const supabase = await createClient();
  // If this fails, the pop-up only shows once more than it should.
  await supabase.rpc("survey_reminder_shown", { survey_id: id });
}
