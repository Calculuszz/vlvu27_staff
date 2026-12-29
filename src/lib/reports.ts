import { z } from "zod";

/** Why someone reports a message, in both systems. */
export const reasons = [
  { id: "uncomfortable", label: "ทำให้ไม่สบายใจ" },
  { id: "abusive", label: "หยาบคายหรือคุกคาม" },
  { id: "private", label: "เปิดเผยข้อมูลส่วนตัว" },
  { id: "other", label: "เรื่องอื่น" },
] as const;

export const reason = z.enum(reasons.map(({ id }) => id));

export type Reason = z.infer<typeof reason>;
