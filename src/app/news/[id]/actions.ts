"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

/** Takes the hand off the pager. Nothing is lost when it fails. */
export async function openEvent(id: string) {
  if (!z.guid().safeParse(id).success) return;
  const supabase = await createClient();
  const { data: first } = await supabase.rpc("open_event", { event_id: id });
  // The overview may still be in the browser, with the hand.
  if (first) revalidatePath("/");
}
