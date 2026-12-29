"use server";

import { revalidatePath } from "next/cache";
import { signedOut } from "@/lib/staff/messages";
import { favoriteFoods } from "@/lib/staff/schema";
import { createClient } from "@/lib/supabase/server";

const invalid = "ใส่ได้ไม่เกิน 5 อย่าง แก้แล้วลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": invalid,
  "42501": signedOut,
};

/** Returns an error message to show, or nothing when the foods were saved. */
export async function saveFoods(foods: string[]) {
  const input = favoriteFoods.array().max(5).safeParse(foods);
  const written = favoriteFoods.safeParse(input.data?.join(","));
  if (!written.success) return invalid;

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_my_favorite_foods", {
    foods: written.data,
  });
  if (error) {
    return messages[error.code] ?? "ระบบขัดข้อง ที่ใส่ไว้ยังอยู่ครบในหน้านี้";
  }
  revalidatePath("/profile/foods");
}
