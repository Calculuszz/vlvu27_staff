"use server";

import { hintsInput } from "@/lib/hints/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const messages: Record<string, string> = {
  "42501": signedOut,
  "55000": "มีข้อที่ส่งถึงคู่ไประหว่างที่เขียน แก้ข้อนั้นไม่ได้แล้ว กดบันทึกอีกครั้งเพื่อเก็บข้อที่เหลือ",
};

/**
 * Returns an error message to show, or nothing when all four were saved. Never
 * log what someone wrote about themselves.
 */
export async function saveHints(bodies: string[]) {
  const parsed = hintsInput.safeParse(bodies);
  if (!parsed.success) return "ข้อความยาวเกินไป ลดลงแล้วลองอีกครั้ง";
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_hints", { bodies: parsed.data });
  if (error) return messages[error.code] ?? "ลองกดบันทึกอีกครั้ง";
}
