"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { staffInput, type StaffInput } from "@/lib/staff/schema";
import { createClient } from "@/lib/supabase/server";

const page = "/buddy/admin/staff";
const failed = "ทำไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "22023": "ข้อมูลบางช่องไม่ถูกต้อง แก้แล้วลองอีกครั้ง",
  "23505": "มีคนอื่นใช้รหัสนิสิตหรืออีเมลนี้อยู่แล้ว",
  "42501":
    "บัญชีนี้แก้คนนี้ไม่ได้ ถ้าเป็นผู้ดูแล ให้ผู้ดูแลระบบหลักเป็นคนแก้รหัส อีเมล หรือปิดให้ หรืออาจหมดเวลาเข้าสู่ระบบแล้ว",
  "55000": "ต้องมีผู้ดูแลระบบหลักที่เข้าเว็บแล้วเหลืออย่างน้อย 1 คน",
  P0002: "ไม่พบคนนี้แล้ว โหลดหน้านี้ใหม่",
};

/** Adds someone when there is no ID. Returns an error message, or nothing. */
export async function saveStaff(id: string | null, input: StaffInput) {
  const person = staffInput.safeParse(input);
  if (!person.success || !z.guid().nullable().safeParse(id).success) {
    return messages["22023"];
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_staff", {
    staff_id: id,
    ...person.data,
  });
  if (error) return messages[error.code] ?? failed;
  revalidatePath(page);
}

/** Returns an error message, or nothing. */
export async function setStaffActive(id: string, active: boolean) {
  const input = z
    .object({ staff_id: z.guid(), active: z.boolean() })
    .safeParse({ staff_id: id, active });
  if (!input.success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_staff_active", input.data);
  if (error) return messages[error.code] ?? failed;
  revalidatePath(page);
}

const people = z.array(staffInput).max(2000);
const preview = z.array(
  z.object({
    staff_id: z.string().nullable(),
    status: z.enum(["new", "changed", "same", "invalid", "clash"]),
    /** What they are afterwards, which is not always what the file says. */
    student_id: z.string().nullable(),
    email: z.string().nullable(),
  }),
);

/** What each row would do, in the same order, or an error message. */
export async function previewImport(input: StaffInput[]) {
  const rows = people.safeParse(input);
  if (!rows.success) return messages["22023"]!;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_staff_import", {
    rows: rows.data,
  });
  if (error) return messages[error.code] ?? failed;
  return preview.parse(data);
}

const imported = z.object({ added: z.number(), changed: z.number() });

/** Imports every row or none. Returns how many people, or an error message. */
export async function importStaff(input: StaffInput[]) {
  const rows = people.safeParse(input);
  if (!rows.success) return messages["22023"]!;
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("import_staff", { rows: rows.data })
    .single();
  if (error) {
    return error.code === "22023"
      ? "รายชื่อเปลี่ยนไประหว่างที่ตรวจ อัปโหลดไฟล์ใหม่อีกครั้ง"
      : (messages[error.code] ?? failed);
  }
  revalidatePath(page);
  return imported.parse(data);
}
