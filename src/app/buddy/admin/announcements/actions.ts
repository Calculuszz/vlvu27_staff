"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  type AnnouncementInput,
  announcementInput,
  MAX_REASON,
} from "@/lib/announcements/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการหน้านี้",
  "22008": "เวลานี้ผ่านไปแล้ว ตรวจวันที่และเวลาอีกครั้ง",
  "55000": "ประกาศนี้เปลี่ยนไปแล้ว โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
  P0002: "ไม่พบประกาศนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

function refresh() {
  revalidatePath("/buddy/admin/announcements");
  revalidatePath("/news");
  revalidatePath("/news/[id]", "page");
  revalidatePath("/");
}

/** Returns an error message to show, or nothing when it was saved. */
export async function saveAnnouncement(
  input: AnnouncementInput,
  publish: boolean,
) {
  const parsed = announcementInput.safeParse(input);
  if (!parsed.success || typeof publish !== "boolean") return failed;

  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_announcement", {
    announcement_id: id,
    ...fields,
    publish,
  });
  if (error) return messages[error.code] ?? failed;
  refresh();
}

/** Returns an error message to show, or nothing when it is cancelled. */
export async function cancelAnnouncement(id: string, reason: string) {
  const parsed = z
    .object({ id: z.guid(), reason: z.string().trim().max(MAX_REASON) })
    .safeParse({ id, reason });
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_announcement", {
    announcement_id: id,
    reason: parsed.data.reason,
  });
  if (error) return messages[error.code] ?? failed;
  refresh();
}

/** Returns an error message to show, or nothing when the draft is gone. */
export async function deleteAnnouncement(id: string) {
  if (!z.guid().safeParse(id).success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_announcement", {
    announcement_id: id,
  });
  if (error) return messages[error.code] ?? "ลบไม่สำเร็จ ลองอีกครั้ง";
  refresh();
}
