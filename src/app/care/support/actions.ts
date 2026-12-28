"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { type SupportInput, supportInput } from "@/lib/support/schema";

const invalid = "ข้อมูลบางช่องไม่ถูกต้อง กลับไปแก้แล้วส่งอีกครั้ง";
const messages: Record<string, string> = {
  "22023": invalid,
  "42501": "หมดเวลาเข้าสู่ระบบ คัดลอกข้อความเก็บไว้ แล้วเข้าสู่ระบบใหม่",
  "55000": "ตอนนี้ยังไม่มี HR ที่รับเรื่องครบ 2 คน จึงยังส่งไม่ได้ ถ้าเร่งด่วนโทร 1323",
};
const failed = "ระบบขัดข้อง ข้อความที่พิมพ์ไว้ยังอยู่ครบ ลองส่งอีกครั้งได้เลย";

/**
 * Sends a request, or changes the one that is still open. Returns an error
 * message to show, or nothing when HR has it.
 * Never log what someone wrote (see README, Privacy and Security).
 */
export async function requestSupport(input: SupportInput) {
  const parsed = supportInput.safeParse(input);
  if (!parsed.success) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.rpc("request_support", parsed.data);
  if (error) return messages[error.code] ?? failed;
  refresh();
}

/** Deletes the open request. Returns an error message to show, or nothing. */
export async function cancelSupportRequest() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_support_request");
  if (error) return "ยกเลิกไม่สำเร็จ ลองอีกครั้ง";
  refresh();
}
