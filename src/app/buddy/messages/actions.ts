"use server";

import {
  type MessageReport,
  messageReport,
  type NewMessage,
  newMessage,
} from "@/lib/messages/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";
import { closedChat } from "./texts";

const notSent = "ส่งไม่สำเร็จ";
const sendMessages: Record<string, string> = {
  "42501": signedOut,
  "54000": "ส่งเร็วไปนิด รอสักครู่",
  "55000": closedChat,
  P0002: "ทีมเอาคลิปนี้ออกแล้ว เลือกคลิปอื่นแทนได้",
};

/**
 * Returns an error message to show, or nothing when the message was sent. Never
 * log anything here: nobody but the two of them may read what they write.
 */
export async function sendMessage(input: NewMessage) {
  const parsed = newMessage.safeParse(input);
  if (!parsed.success) return notSent;

  const { chat, id, body, clip } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_message", {
    pair_id: chat,
    message_id: id,
    body,
    clip_id: clip,
  });
  if (error) return sendMessages[error.code] ?? notSent;
}

const notReported = "รายงานไม่สำเร็จ ลองอีกครั้ง";
const reportMessages: Record<string, string> = {
  "42501": signedOut,
  P0002: "ไม่พบข้อความนี้แล้ว โหลดหน้านี้ใหม่",
};

/** Returns an error message to show, or nothing when the report was sent. */
export async function reportMessage(input: MessageReport) {
  const parsed = messageReport.safeParse(input);
  if (!parsed.success) return notReported;

  const { id, reason, details } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_message", {
    message_id: id,
    reason,
    details,
  });
  if (error) return reportMessages[error.code] ?? notReported;
}
