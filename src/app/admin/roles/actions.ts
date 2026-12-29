"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const input = z.object({ staff_id: z.guid(), granted: z.boolean() });

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้แก้สิทธิ์ไม่ได้ หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "ต้องมีผู้ดูแลที่เข้าเว็บแล้วเหลืออย่างน้อย 1 คน",
  P0002: "คนนี้ไม่อยู่ในรายชื่อที่เข้าเว็บได้แล้ว",
};

/** Makes someone an admin or ordinary Staff. Returns an error message, or nothing. */
export async function setAdmin(id: string, granted: boolean) {
  const parsed = input.safeParse({ staff_id: id, granted });
  if (!parsed.success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_role", {
    ...parsed.data,
    role: "admin",
  });
  if (error) return messages[error.code] ?? failed;
  revalidatePath("/admin/roles");
}
