"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { channels, type SupportStep, supportStep } from "@/lib/support/schema";

const failed = "ทำรายการไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้ไม่ใช่ HR ที่รับเรื่อง หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "ต้องติดต่อก่อนจึงจะปิดเรื่องได้",
  P0002: "คำขอนี้ถูกยกเลิกหรือปิดไปแล้ว",
};

const opened = z
  .array(
    z.object({
      channel: z.enum(channels.map(({ id }) => id)),
      contact: z.string(),
      details: z.string().nullable(),
    }),
  )
  .length(1);

export type OpenedContact = z.infer<typeof opened>[number];

/**
 * Reads the contact of one request. The database records who did.
 * Never log what comes back (see README, Privacy and Security).
 */
export async function openContact(
  id: string,
): Promise<{ found: OpenedContact } | { problem: string }> {
  if (!z.uuid().safeParse(id).success) return { problem: failed };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_support_request", {
    request_id: id,
  });
  // Also when it was refused: the list on screen is out of date.
  revalidatePath("/care/admin/support");
  if (error) return { problem: messages[error.code] ?? failed };
  const parsed = opened.safeParse(data);
  return parsed.success ? { found: parsed.data[0]! } : { problem: failed };
}

/** Returns an error message to show, or nothing when it was saved. */
export async function moveRequest(input: SupportStep) {
  const parsed = supportStep.safeParse(input);
  if (!parsed.success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_support_request", {
    request_id: parsed.data.id,
    step: parsed.data.step,
  });
  revalidatePath("/care/admin/support");
  if (error) return messages[error.code] ?? failed;
}
