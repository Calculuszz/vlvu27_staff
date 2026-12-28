"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const page = "/buddy/admin/pairs";
const failed = "ทำไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": "จับคู่สองคนนี้ไม่ได้ เลือกใหม่อีกครั้ง",
  "23505": "มีคนในนี้เพิ่งถูกจับคู่ไปแล้ว ดูรายชื่อล่าสุดแล้วเลือกใหม่",
  "42501": "บัญชีนี้จัดการคู่ไม่ได้ หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "คู่นี้เพิ่งถูกเปลี่ยนไปแล้ว ปิดหน้าต่างนี้แล้วดูรายชื่อล่าสุด",
  P0002: "มีคนในนี้ถูกปิดไม่ให้เข้าเว็บแล้ว เลือกคนอื่น",
};

/** Returns an error message, or nothing. */
async function call(name: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  // Also after an error, which often means that the page is out of date.
  revalidatePath(page);
  if (error) return messages[error.code] ?? failed;
}

const pair = z.object({ buddy: z.guid(), budder: z.guid() });
export type PairInput = z.infer<typeof pair>;

export async function setPair(input: PairInput) {
  const parsed = pair.safeParse(input);
  if (!parsed.success) return failed;
  return call("set_pair", parsed.data);
}

const change = z.object({
  pair_id: z.guid(),
  stays: z.guid(),
  joins: z.guid(),
});

export async function changePair(input: z.infer<typeof change>) {
  const parsed = change.safeParse(input);
  if (!parsed.success) return failed;
  return call("change_pair", parsed.data);
}

export async function endPair(pairId: string) {
  const parsed = z.guid().safeParse(pairId);
  if (!parsed.success) return failed;
  return call("end_pair", { pair_id: parsed.data });
}

const pairs = z.array(pair).min(1).max(2000);

/** Imports every pair or none. */
export async function importPairs(input: PairInput[]) {
  const parsed = pairs.safeParse(input);
  if (!parsed.success) return failed;
  const problem = await call("import_pairs", { rows: parsed.data });
  return problem && problem !== failed && problem !== messages["42501"]
    ? "รายชื่อเปลี่ยนไประหว่างที่ตรวจ อัปโหลดไฟล์ใหม่อีกครั้ง"
    : problem;
}

const impact = z.object({
  messages: z.number(),
  letters: z.number(),
  missions: z.number(),
  points: z.number(),
});
export type PairImpact = z.infer<typeof impact>;

/** Only numbers, never what was written. Or an error message. */
export async function getPairImpact(pairId: string) {
  const parsed = z.guid().safeParse(pairId);
  if (!parsed.success) return failed;
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("pair_impact", { pair_id: parsed.data })
    .maybeSingle();
  if (error) return messages[error.code] ?? failed;
  if (!data) {
    revalidatePath(page);
    return messages["55000"]!;
  }
  return impact.parse(data);
}
