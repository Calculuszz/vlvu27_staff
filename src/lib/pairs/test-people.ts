import type { StaffPerson } from "@/lib/staff/admin";

/** Someone for a test. */
export const person = (
  n: number,
  more: Partial<StaffPerson> = {},
): StaffPerson => ({
  id: `id-${n}`,
  student_id: `680000000${n}`,
  email: "",
  full_name: "",
  nickname: `Person ${n}`,
  department: "Workshop",
  faculty: "",
  major: "",
  year: "",
  favorite_foods: "",
  active: true,
  signed_in: true,
  ...more,
});
