import "server-only";
import { io } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { requireStaff } from "@/lib/staff/current";
import { createClient } from "@/lib/supabase/server";

const profile = z.object({
  alias: z.string(),
  hint: z.string().nullable(),
  expectation: z.string().nullable(),
  birthday: z.string().nullable(),
  // Postgres breaks base64 into lines.
  photo: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .nullable(),
});

/** What the visitor wrote for their pair, or null before the first time. */
export async function getMyBuddyProfile() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_buddy_profile");
  if (error) throw new Error(`my_buddy_profile failed: ${error.code}`);
  const parsed = z.array(profile).safeParse(data);
  // Not the parsing error, which would repeat what the row says.
  if (!parsed.success)
    throw new Error("my_buddy_profile returned unknown data");
  return parsed.data[0] ?? null;
}

/** For pages that work without the photo, too. */
export async function getMyPhoto() {
  // Supabase compares the session's expiry with the clock.
  await io();
  try {
    return (await getMyBuddyProfile())?.photo ?? undefined;
  } catch (error) {
    unstable_rethrow(error);
    logger.error("the photo of the visitor could not load");
  }
}

/** The alias of the visitor, or null for someone who has none yet. */
export async function getMyAlias(page: string) {
  await requireStaff(page);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_alias");
  if (error) throw new Error(`my_alias failed: ${error.code}`);
  return z.string().nullable().parse(data);
}

/**
 * The alias of the visitor. Someone who has none yet is sent to choose one, and
 * then back to `page`. Call it in every Buddy&Budder page for Staff.
 */
export async function requireAlias(page: string) {
  const alias = await getMyAlias(page);
  if (!alias) redirect(`/buddy/setup?${new URLSearchParams({ next: page })}`);
  return alias;
}
