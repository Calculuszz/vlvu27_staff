import { z } from "zod";

export const roles = ["buddy_admin", "care_admin", "system_admin"] as const;
export type Role = (typeof roles)[number];

/** Student emails are <student ID>@student.chula.ac.th, as in private.student_id_of. */
const studentEmail = /^([^@]+)@student\.chula\.ac\.th$/;

/** Cells of a spreadsheet can have spaces at the end, or twice in a row. */
const text = z
  .string()
  .transform((value) => value.normalize("NFC").replace(/\s+/g, " ").trim())
  .pipe(z.string().max(200, "ยาวเกิน 200 ตัวอักษร"));

/** Names with commas or new lines between them, as in "ชาไทย, ส้มตำ". */
export const favoriteFoods = z
  .string()
  .transform((value) => [
    ...new Set(
      value
        .normalize("NFC")
        .split(/[,，、;\n]/)
        .map((food) => food.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  ])
  .refine((list) => list.length <= 5, "ใส่ได้ไม่เกิน 5 อย่าง")
  .transform((list) => list.join(", "))
  .pipe(z.string().max(200, "ยาวเกิน 200 ตัวอักษร"));

/**
 * One person as HR writes them. A blank means not known. private.valid_staff in
 * the database has the same rules, and also knows the departments.
 */
export const staffInput = z
  .object({
    student_id: z
      .string()
      .transform((value) => value.replace(/[\s-]/g, "").replace(/\.0+$/, ""))
      .superRefine((id, { addIssue }) => {
        if (/^\d(\.\d+)?E\+?\d+$/i.test(id)) {
          addIssue("Excel ย่อรหัสจนเลขหาย ตั้งคอลัมน์เป็นข้อความ แล้วใส่รหัสใหม่");
        } else if (id && !/^\d{10}$/.test(id)) {
          addIssue("รหัสนิสิตต้องมี 10 หลัก");
        }
      }),
    email: z
      .string()
      .transform((value) => value.trim().toLowerCase())
      .pipe(
        z
          .string()
          .max(200, "ยาวเกิน 200 ตัวอักษร")
          .regex(/^([^\s@]+@[^\s@]+\.[^\s@]+)?$/, "อีเมลไม่ครบ"),
      ),
    full_name: text,
    nickname: text,
    department: text,
    faculty: text,
    major: text,
    year: z
      .string()
      .transform((value) => value.replace(/^\s*(ชั้น)?ปี(ที่)?/, "").trim())
      .pipe(z.string().regex(/^[1-9]?$/, "ชั้นปีต้องเป็นเลข 1 ถึง 9")),
    favorite_foods: favoriteFoods,
  })
  .superRefine((person, { addIssue }) => {
    const { student_id, email } = person;
    if (!student_id && !email) {
      addIssue({
        code: "custom",
        path: ["student_id"],
        message: "ต้องมีรหัสนิสิตหรืออีเมล ไม่อย่างนั้นจะเข้าสู่ระบบไม่ได้",
      });
    }
    const id = studentEmail.exec(email)?.[1];
    if (id && !student_id && !/^\d{10}$/.test(id)) {
      addIssue({
        code: "custom",
        path: ["email"],
        message: "อีเมลนิสิตต้องขึ้นต้นด้วยรหัส 10 หลัก",
      });
    }
    if (id && student_id && id !== student_id) {
      addIssue({
        code: "custom",
        path: ["email"],
        message: "อีเมลนิสิตกับรหัสนิสิตเป็นคนละเลข",
      });
    }
  })
  // Signing in with a student email looks for the student ID.
  .transform((person) => ({
    ...person,
    student_id:
      person.student_id || (studentEmail.exec(person.email)?.[1] ?? ""),
  }));

export type StaffInput = z.infer<typeof staffInput>;
export type StaffField = keyof StaffInput;

export const fieldNames: Record<StaffField, string> = {
  student_id: "รหัสนิสิต",
  email: "อีเมล",
  full_name: "ชื่อ-นามสกุล",
  nickname: "ชื่อเล่น",
  department: "ฝ่าย",
  faculty: "คณะ",
  major: "ภาควิชา",
  year: "ชั้นปี",
  favorite_foods: "ของที่ชอบกิน",
};

export const staffFields = Object.keys(fieldNames) as StaffField[];
