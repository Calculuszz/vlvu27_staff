import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { roles } from "./schema";

const roleHolder = z.object({
  id: z.string(),
  name: z.string(),
  /** The student ID or email, to tell people with one nickname apart. */
  login: z.string(),
  department: z.string().nullable(),
  signed_in: z.boolean(),
  roles: z.array(z.enum(roles)),
});
export type RoleHolder = z.infer<typeof roleHolder>;

const blank = z
  .string()
  .nullable()
  .transform((value) => value ?? "");
const staffPerson = z.object({
  id: z.string(),
  student_id: blank,
  email: blank,
  full_name: blank,
  nickname: blank,
  department: blank,
  faculty: blank,
  major: blank,
  year: z
    .number()
    .nullable()
    .transform((value) => value?.toString() ?? ""),
  favorite_foods: blank,
  active: z.boolean(),
  signed_in: z.boolean(),
});
/** Like StaffInput, with "" for what HR has not told us. */
export type StaffPerson = z.infer<typeof staffPerson>;

async function rows<T>(name: string, row: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = z.array(row).safeParse(data);
  // Not the parsing error, which would repeat what the rows say.
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** Everyone who can get a role. Only for the main system admin. */
export const listRoleHolders = () => rows("list_staff_roles", roleHolder);

/** These two are for Buddy–Budder admins and the main system admin. */
export const listStaff = () => rows("list_staff", staffPerson);
export const listDepartments = () => rows("staff_departments", z.string());
