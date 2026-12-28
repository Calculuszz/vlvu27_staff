"use server";

import { revalidatePath } from "next/cache";
import { createAnonymousClient } from "@/lib/supabase/anonymous";
import { createClient } from "@/lib/supabase/server";
import {
  type ThanksInput,
  thanksInput,
  type ThanksReport,
  thanksReport,
} from "@/lib/thanks/schema";

const invalid = "ข้อความว่างหรือยาวเกินไป แก้แล้วลองอีกครั้ง";
const sendMessages: Record<string, string> = {
  "22023": invalid,
  "42501": "เปิดหน้านี้ไว้นานเกินไป คัดลอกข้อความเก็บไว้ แล้วโหลดหน้าใหม่",
  P0002: "ไม่พบคนรับในรายชื่อ Staff แล้ว เลือกคนรับอีกครั้ง",
};

/**
 * Returns an error message to show, or nothing when the message was sent.
 * Without a name, never read the session here, and never log anything: the
 * request must not show who sent the message (see README, Privacy and Security).
 */
export async function sendThanks(input: ThanksInput) {
  const parsed = thanksInput.safeParse(input);
  if (!parsed.success) return invalid;

  const { pass, id, to, message, signed } = parsed.data;
  const thanks = { thanks_id: id, recipient_id: to, message };
  const { error } = signed
    ? await (await createClient()).rpc("send_thanks", thanks)
    : await createAnonymousClient().rpc("send_unnamed_thanks", {
        pass,
        ...thanks,
      });
  if (error) {
    return sendMessages[error.code] ?? "ระบบขัดข้อง ข้อความยังอยู่ครบในหน้านี้";
  }
}

const failed = "รายงานไม่สำเร็จ ลองอีกครั้ง";
const reportMessages: Record<string, string> = {
  "42501": "หลุดจากระบบแล้ว เข้าสู่ระบบแล้วลองอีกครั้ง",
  P0002: "ไม่พบข้อความนี้แล้ว โหลดหน้านี้ใหม่",
};

/** Returns an error message to show, or nothing when the report was sent. */
export async function reportThanks(input: ThanksReport) {
  const parsed = thanksReport.safeParse(input);
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("report_thanks", {
    thanks_id: parsed.data.id,
    reason: parsed.data.reason,
  });
  if (error) return reportMessages[error.code] ?? failed;

  revalidatePath("/care/thanks");
}
