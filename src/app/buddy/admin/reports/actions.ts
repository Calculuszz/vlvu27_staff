"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ReportReview, reportReview } from "@/lib/message-reports/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "ทำรายการไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการข้อความที่ถูกรายงาน หรือหมดเวลาเข้าสู่ระบบแล้ว",
  P0002: "ไม่พบข้อความนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Returns an error message to show, or nothing when the decision was saved. */
export async function reviewReport(input: ReportReview) {
  const parsed = reportReview.safeParse(input);
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_report", {
    report_id: parsed.data.id,
    decision: parsed.data.decision,
  });
  if (error) return messages[error.code] ?? failed;

  revalidatePath("/buddy/admin/reports");
}

/**
 * The alias of who sent a reported message, or null when they have none. The
 * database records who asked. Never log what comes back.
 */
export async function openSender(
  id: string,
): Promise<{ alias: string | null } | { problem: string }> {
  if (!z.guid().safeParse(id).success) return { problem: failed };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_report_sender", {
    report_id: id,
  });
  if (error) return { problem: messages[error.code] ?? failed };
  const alias = z.string().nullable().safeParse(data);
  return alias.success ? { alias: alias.data } : { problem: failed };
}
