import "server-only";
import { cache } from "react";
import { z } from "zod";
import { getMe } from "@/lib/staff/me";
import { createClient } from "@/lib/supabase/server";
import { adminAnnouncement, announcement } from "./schema";

/** For admins: drafts first, then the newest. */
export async function listAnnouncements() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_announcements_admin");
  if (error) throw new Error(`list_announcements_admin failed: ${error.code}`);
  // Zod's own error could carry a draft into the logs.
  const parsed = z.array(adminAnnouncement).safeParse(data);
  if (!parsed.success)
    throw new Error("list_announcements_admin returned unknown data");
  return parsed.data;
}

/**
 * What Staff may read: the next events first, then the latest news. Empty for
 * anyone who is not on the Staff list.
 */
export const getAnnouncements = cache(async () => {
  if (!(await getMe())?.info) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("announcements");
  if (error) throw new Error(`announcements failed: ${error.code}`);
  return z.array(announcement).parse(data);
});

/** Whether the visitor has opened the page of an event. */
export async function hasOpened(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("event_opened", { event_id: id });
  if (error) throw new Error(`event_opened failed: ${error.code}`);
  return z.boolean().parse(data);
}

/** Null for a draft too, so a link to one gives nothing away. */
export const getAnnouncement = cache(async (id: string) => {
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_announcement", {
    announcement_id: id,
  });
  if (error) throw new Error(`get_announcement failed: ${error.code}`);
  return z.array(announcement).parse(data)[0] ?? null;
});
