import "server-only";
import { z } from "zod";
import { getAnnouncements } from "@/lib/announcements/data";
import { createClient } from "@/lib/supabase/server";
import { leaderboardRow } from "./schema";

/**
 * The latest published ranking: the first ten and the visitor's own pairs.
 * Empty before the first one.
 */
export async function getLeaderboard() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("leaderboard");
  if (error) throw new Error(`leaderboard failed: ${error.code}`);
  return z.array(leaderboardRow).parse(data);
}

/** When the next regular meeting starts, if it has been announced. */
export async function getNextMeeting() {
  const next = (await getAnnouncements()).find(
    ({ upcoming, title }) => upcoming && title.includes("ประชุมสามัญ"),
  );
  return next?.starts_at ?? undefined;
}
