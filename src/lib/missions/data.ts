import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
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
