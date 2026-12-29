import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { message } from "./schema";

export const PAGE = 30;

/**
 * A page of a chat, oldest first: the latest, or the one before a time. The page
 * asks on the server, and the browser asks again when there is something new.
 */
export async function listMessages(
  supabase: SupabaseClient,
  chat: string,
  before?: string,
) {
  const { data, error } = await supabase.rpc("list_messages", {
    pair_id: chat,
    before,
    page_size: PAGE,
  });
  if (error) {
    throw new Error(`list_messages failed: ${error.code}`, {
      cause: error.code,
    });
  }
  // Zod's own error could carry what people wrote into the logs.
  const parsed = z.array(message).safeParse(data);
  if (!parsed.success) throw new Error("list_messages returned unknown data");
  return parsed.data.toReversed();
}
