"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Tells the admins that TikTok does not have the video any more. */
export async function reportGone(id: string) {
  if (!z.guid().safeParse(id).success) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("clip_failed", { clip_id: id });
  return !error;
}
