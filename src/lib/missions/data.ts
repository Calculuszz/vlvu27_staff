import "server-only";
import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { myMission, nextMission, type NextMission } from "./mine";
import { progressRow } from "./progress";
import { type Mission, missionKinds, missionStatuses } from "./schema";

const row = z
  .object({
    id: z.string(),
    title: z.string(),
    details: z.string(),
    kind: z.enum(missionKinds),
    week_no: z.number().nullable(),
    starts_on: z.string(),
    ends_on: z.string(),
    status: z.enum(missionStatuses),
    confirmed: z.boolean(),
  })
  .transform(({ week_no, starts_on, ends_on, ...mission }): Mission => ({
    ...mission,
    weekNo: week_no?.toString() ?? "",
    startsOn: starts_on,
    endsOn: ends_on,
  }));

/** Every mission, the open ones first. Only for Buddy–Budder admins. */
export async function listMissions() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_missions_admin");
  if (error) throw new Error(`list_missions_admin failed: ${error.code}`);
  return z.array(row).parse(data);
}

/**
 * What is open, and what has closed since the pair began, the latest first.
 * Without a pair only what is open. Read once per request.
 */
export const listMyMissions = cache(async (chat?: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_missions", {
    pair_id: chat ?? null,
  });
  if (error) throw new Error(`my_missions failed: ${error.code}`);
  return z.array(myMission).parse(data);
});

/** What a pair of the visitor has done so far, the earliest first. */
export async function getMyProgress(chat: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_progress", { pair_id: chat });
  if (error) throw new Error(`my_progress failed: ${error.code}`);
  return z.array(progressRow).parse(data);
}

/** When the next weekly mission opens, if an admin has set one. */
export const getNextMission = cache(
  async (): Promise<NextMission | undefined> => {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("next_mission");
    if (error) throw new Error(`next_mission failed: ${error.code}`);
    return z.array(nextMission).parse(data)[0];
  },
);
