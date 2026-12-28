import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { changeItem, publishedChange } from "./schema";

/** For admins: drafts first, then what Staff see, newest first. */
export async function listChanges() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_changes");
  if (error) throw new Error(`list_changes failed: ${error.code}`);
  // Zod's own error could carry a draft into the logs.
  const parsed = z.array(changeItem).safeParse(data);
  if (!parsed.success) throw new Error("list_changes returned unknown data");
  return parsed.data;
}

/** For Staff, newest first. Returns null when signed out. */
export async function getPublishedChanges() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return null;

  const { data, error } = await supabase.rpc("published_changes");
  if (error) throw new Error(`published_changes failed: ${error.code}`);
  return z.array(publishedChange).parse(data);
}
