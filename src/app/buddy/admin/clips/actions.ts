"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ClipInput, clipInput } from "@/lib/clips/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการหน้านี้",
  "23505": "มีคลิปนี้อยู่แล้ว โหลดหน้านี้ใหม่เพื่อดูรายการล่าสุด",
  P0002: "ไม่พบคลิปนี้ โหลดหน้านี้ใหม่เพื่อดูรายการล่าสุด",
};

async function change(name: string, args: object) {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  if (error) return messages[error.code] ?? failed;
  revalidatePath("/buddy", "layout");
}

/** Each of these returns an error message to show, or nothing when it worked. */
export async function saveClip(input: ClipInput) {
  const parsed = clipInput.safeParse(input);
  if (!parsed.success) return failed;
  const { id, video, caption } = parsed.data;
  return change("save_clip", { clip_id: id, video_id: video, caption });
}

const choice = z.object({ id: z.guid(), yes: z.boolean() });

export async function setClipHidden(id: string, hidden: boolean) {
  if (!choice.safeParse({ id, yes: hidden }).success) return failed;
  return change("set_clip_hidden", { clip_id: id, hidden });
}

/** Takes the mark away that Staff could not open it. A hidden clip stays hidden. */
export async function keepClip(id: string) {
  if (!z.guid().safeParse(id).success) return failed;
  return change("clip_works", { clip_id: id });
}

export async function moveClip(id: string, up: boolean) {
  if (!choice.safeParse({ id, yes: up }).success) return failed;
  return change("move_clip", { clip_id: id, up });
}
