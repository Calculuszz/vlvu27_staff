"use server";

import {
  type BuddyProfile,
  buddyProfileInput,
} from "@/lib/buddy-profile/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const aliasMessages: Record<string, string> = {
  "23505": "ชื่อนี้มีคนใช้แล้ว ลองชื่ออื่น",
  // Does not say why, so nobody can find out which words are blocked.
  "23514": "ใช้ชื่อนี้ไม่ได้ ลองชื่ออื่น",
};

/**
 * Returns what to show, or nothing when the profile was saved. Never log what
 * someone wrote about themselves.
 */
export async function saveBuddyProfile(
  input: BuddyProfile,
): Promise<{ alias?: string; other?: string } | undefined> {
  const parsed = buddyProfileInput.safeParse(input);
  if (!parsed.success) return { other: "ข้อมูลไม่ถูกต้อง แก้แล้วลองอีกครั้ง" };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_buddy_profile", parsed.data);
  if (!error) return;
  if (error.code === "42501") return { other: signedOut };
  const alias = aliasMessages[error.code];
  return alias ? { alias } : { other: "บันทึกไม่สำเร็จ ลองอีกครั้ง" };
}
