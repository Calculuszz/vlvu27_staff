"use server";

import { z } from "zod";
import {
  type LetterReport,
  letterReport,
  type NewLetter,
  newLetter,
} from "@/lib/letters/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const nameMessages: Record<string, string> = {
  "23505": "ชื่อนี้เป็นชื่อในวงการของคนอื่น ลองชื่ออื่น",
  // Does not say why, so nobody can find out which words are blocked.
  "23514": "ใช้ชื่อนี้ไม่ได้ ลองชื่ออื่น",
};
const sendMessages: Record<string, string> = {
  "42501": signedOut,
  "54000": "วันนี้ส่งครบ 5 ฉบับแล้ว พรุ่งนี้กลับมาส่งฉบับนี้ได้",
  "55000": "คู่นี้จบแล้ว ส่งจดหมายเพิ่มไม่ได้",
};
const notSent = "ลองกดส่งอีกครั้ง";

/**
 * Returns what to show, or nothing when the letter was sent. Never log anything
 * here: nobody but the two of them may read what they write.
 */
export async function sendLetter(
  input: NewLetter,
): Promise<{ name?: string; other?: string } | undefined> {
  const parsed = newLetter.safeParse(input);
  if (!parsed.success) return { other: notSent };

  const { chat, id, body, signedAs, showRealName } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_letter", {
    pair_id: chat,
    letter_id: id,
    body,
    signed_as: signedAs,
    show_real_name: showRealName,
  });
  if (!error) return;
  const name = nameMessages[error.code];
  return name ? { name } : { other: sendMessages[error.code] ?? notSent };
}

const notFound = "ไม่พบจดหมายนี้แล้ว โหลดหน้านี้ใหม่";

/** Returns an error message to show, or nothing when the envelope is open. */
export async function openLetter(id: string) {
  if (!z.guid().safeParse(id).success) return notFound;
  const supabase = await createClient();
  const { error } = await supabase.rpc("open_letter", { letter_id: id });
  if (!error) return;
  if (error.code === "42501") return signedOut;
  return error.code === "P0002" ? notFound : "เปิดซองไม่สำเร็จ ลองอีกครั้ง";
}

const notReported = "รายงานไม่สำเร็จ ลองอีกครั้ง";
const reportMessages: Record<string, string> = {
  "42501": signedOut,
  P0002: notFound,
};

/** Returns an error message to show, or nothing when the report was sent. */
export async function reportLetter(input: LetterReport) {
  const parsed = letterReport.safeParse(input);
  if (!parsed.success) return notReported;

  const { id, reason, details } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_letter", {
    letter_id: id,
    reason,
    details,
  });
  if (error) return reportMessages[error.code] ?? notReported;
}
