"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  confirmWord,
  type DeletionTarget,
  deletionTarget,
} from "@/lib/deletion/schema";

const failed = "ทำรายการไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ทำรายการนี้ไม่ได้ หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "รายการนี้เปลี่ยนไปแล้ว ดูสถานะล่าสุดในตาราง",
};

async function run(
  name: "approve_deletion" | "delete_data",
  input: DeletionTarget,
) {
  const parsed = deletionTarget.safeParse(input);
  if (!parsed.success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, parsed.data);
  // Also when it was refused: the list on screen is out of date.
  revalidatePath("/admin/deletion");
  if (error) return messages[error.code] ?? failed;
}

/** Returns an error message to show, or nothing when it was approved. */
export async function approveDeletion(input: DeletionTarget) {
  return run("approve_deletion", input);
}

/** Returns an error message to show, or nothing when the data is gone. */
export async function deleteData(input: DeletionTarget, typed: string) {
  if (typed.trim() !== confirmWord) return `พิมพ์คำว่า ${confirmWord} ก่อน`;
  return run("delete_data", input);
}
