"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { roles } from "@/lib/staff/schema";
import { createClient } from "@/lib/supabase/server";

const input = z.object({
  id: z.guid(),
  changes: z.array(z.object({ role: z.enum(roles), granted: z.boolean() })),
});

const failed = "บันทึกไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "42501": "บัญชีนี้แก้สิทธิ์ไม่ได้ หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "ต้องมีผู้ดูแลระบบหลักที่เข้าเว็บแล้วเหลืออย่างน้อย 1 คน",
  P0002: "คนนี้ไม่อยู่ในรายชื่อที่เข้าเว็บได้แล้ว",
};

/** Returns an error message to show, or nothing when every change was saved. */
export async function saveRoles(
  id: string,
  changes: z.input<typeof input>["changes"],
) {
  const parsed = input.safeParse({ id, changes });
  if (!parsed.success) return failed;
  const supabase = await createClient();
  // Also when one was refused: the ones before it were saved.
  revalidatePath("/admin/roles");
  // Giving up your own admin role comes last, or the rest would be refused.
  const last = ({ role, granted }: (typeof parsed.data.changes)[number]) =>
    Number(role === "system_admin" && !granted);
  const ordered = parsed.data.changes.sort((a, b) => last(a) - last(b));
  for (const { role, granted } of ordered) {
    const { error } = await supabase.rpc("set_staff_role", {
      staff_id: parsed.data.id,
      role,
      granted,
    });
    if (error) return messages[error.code] ?? failed;
  }
}
