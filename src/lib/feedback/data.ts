import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { feedbackItem } from "./schema";

/** Unread messages first. Nothing says who sent a message, or when. */
export async function listFeedback() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_feedback");
  if (error) throw new Error(`list_feedback failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = z.array(feedbackItem).safeParse(data);
  if (!parsed.success) throw new Error("list_feedback returned unknown data");
  return parsed.data;
}
