import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { notification } from "./schema";

/** The latest first. The page asks on the server, and the browser asks again. */
export async function listNotifications(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("my_notifications");
  if (error) {
    throw new Error(`my_notifications failed: ${error.code}`, {
      cause: error.code,
    });
  }
  const parsed = z.array(notification).safeParse(data);
  // Not the parsing error, which would repeat what the row says.
  if (!parsed.success)
    throw new Error("my_notifications returned unknown data");
  return parsed.data;
}
