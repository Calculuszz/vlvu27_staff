"use server";

import { z } from "zod";
import { hintNumber } from "@/lib/hints/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const notOpened = "เปิดซองไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": signedOut,
  P0002: "ไม่พบคำใบ้นี้แล้ว โหลดหน้านี้ใหม่",
};

/** Opens a hint of the partner and returns what is inside, or what went wrong. */
export async function openHint(
  pair: string,
  number: number,
): Promise<{ body: string } | { problem: string }> {
  if (
    !z.guid().safeParse(pair).success ||
    !hintNumber.safeParse(number).success
  )
    return { problem: notOpened };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_hint", {
    pair_id: pair,
    number,
  });
  if (error) return { problem: messages[error.code] ?? notOpened };
  return { body: z.string().parse(data) };
}
