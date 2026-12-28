"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ChangeInput, changeInput } from "@/lib/changes/schema";
import { createClient } from "@/lib/supabase/server";

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการหน้านี้",
  "23514":
    "มีข้อความที่ตรงกับสิ่งที่ Staff พิมพ์มา ลองสรุปใหม่ด้วยคำของคุณเอง คนเขียนจะได้ไม่ถูกเดาตัว",
  P0002: "ไม่พบร่างนี้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Returns an error message to show, or nothing when it was saved. */
export async function saveChange(input: ChangeInput) {
  const parsed = changeInput.safeParse(input);
  if (!parsed.success) return failed;

  const { id, ...change } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_change", {
    change_id: id,
    ...change,
  });
  if (error) return messages[error.code] ?? failed;

  revalidatePath("/care/admin/changes");
  revalidatePath("/care/changes");
}

/** Returns an error message to show, or nothing when the draft is gone. */
export async function deleteChange(id: string) {
  if (!z.guid().safeParse(id).success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_change", { change_id: id });
  if (error) return messages[error.code] ?? "ลบไม่สำเร็จ ลองอีกครั้ง";

  revalidatePath("/care/admin/changes");
}
