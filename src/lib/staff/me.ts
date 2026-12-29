import "server-only";
import { io } from "next/cache";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const info = z.object({
  student_id: z.string().nullable(),
  email: z.string().nullable(),
  full_name: z.string().nullable(),
  nickname: z.string().nullable(),
  department: z.string().nullable(),
  faculty: z.string().nullable(),
  major: z.string().nullable(),
  year: z.number().nullable(),
  favorite_foods: z.string().nullable(),
  roles: z.array(z.enum(["buddy_admin", "care_admin", "system_admin"])),
});

/**
 * What HR has written about the person who is signed in. `info` is null for
 * someone who is not on HR's list. Read once per request, however many parts of
 * a page ask for it.
 */
export const getMe = cache(async () => {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return null;

  const { data, error } = await supabase.rpc("my_staff_info");
  if (error) throw new Error(`my_staff_info failed: ${error.code}`);
  const parsed = z.array(info).safeParse(data);
  // Not the parsing error, which would repeat what the row says.
  if (!parsed.success) throw new Error("my_staff_info returned unknown data");
  return {
    account: session.claims.sub,
    email: session.claims.email ?? null,
    info: parsed.data[0] ?? null,
  };
});
