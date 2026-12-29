import { z } from "zod";
import { MAX_PICTURE_BYTES } from "@/lib/thanks/schema";

const MAX_ALIAS = 20;
export const MAX_HINT = 200;
export const MAX_EXPECTATION = 300;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** The same as private.alias_key in the database. */
export const aliasKey = (alias: string) =>
  alias
    .normalize("NFC")
    .replace(/[\s!-/:-@[-`{-~\u200B-\u200F\u2060\uFE0F\uFEFF]/g, "")
    .toLowerCase();

const link =
  /:\/\/|www\.|\.(com|net|org|io|me|co|th|gg|ly|app|link|site|xyz)(?![a-z0-9_])/i;

/** Postgres counts a character outside the basic plane, such as an emoji, once. */
const length = (value: string) => [...value].length;

/** Mirrors private.checked_name, which also knows the rude words. */
export const alias = z
  .string()
  .transform((value) => value.normalize("NFC").replace(/\s+/g, " ").trim())
  .superRefine((value, { addIssue }) => {
    if (!value) addIssue("ตั้งชื่อในวงการก่อน");
    else if (length(value) < 2 || length(aliasKey(value)) < 2)
      addIssue("ชื่อสั้นไป ใช้อย่างน้อย 2 ตัวอักษร");
    else if (length(value) > MAX_ALIAS)
      addIssue(`ชื่อยาวไป ใช้ไม่เกิน ${MAX_ALIAS} ตัวอักษร นับสระและวรรณยุกต์ด้วย`);
    else if (link.test(value)) addIssue("ใส่ลิงก์ในชื่อไม่ได้");
  });

/** Blank is the same as not written. */
const text = (max: number) =>
  z
    .string()
    .trim()
    .refine((value) => length(value) <= max)
    .transform((value) => value || null)
    .nullable();

/** The day in Bangkok, as "2027-01-11". */
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format();

export const FIRST_BIRTHDAY = "1950-01-01";

/**
 * Mirrors the checks in the public.save_buddy_profile database function, which
 * also knows the rude words and the aliases that are taken.
 */
export const buddyProfileInput = z.object({
  alias,
  hint: text(MAX_HINT),
  expectation: text(MAX_EXPECTATION),
  birthday: z.iso
    .date()
    .refine((day) => day >= FIRST_BIRTHDAY && day <= today())
    .nullable(),
  /** From redrawPicture. Base64 is a third longer than the picture. */
  photo: z
    .string()
    .max(Math.ceil(MAX_PICTURE_BYTES / 3) * 4)
    .nullable(),
});

export type BuddyProfile = z.infer<typeof buddyProfileInput>;

/** Whether an alias is the real name, which would give the reveal away. */
export function isOwnName(alias: string, names: (string | null)[]) {
  const key = aliasKey(alias);
  return names.some(
    (name) =>
      name &&
      [name, ...name.split(/\s+/)].some((part) => aliasKey(part) === key),
  );
}
