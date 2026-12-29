import "server-only";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { adminClip, clip } from "./schema";

async function call<T>(name: string, shape: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  return shape.parse(data);
}

/** What Staff can watch, in order. */
export const listClips = cache(() => call("clips", z.array(clip)));

/** For admins: the hidden ones too. */
export const listAllClips = () => call("list_clips_admin", z.array(adminClip));
