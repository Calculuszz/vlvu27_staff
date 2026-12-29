import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { exportedPair, participation, weekParticipation } from "./schema";

async function rows<T>(name: string, row: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = z.array(row).safeParse(data);
  // Not the parsing error, which would repeat what the rows say.
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** All of these are only for Buddy–Budder admins. */
export const listParticipation = () =>
  rows("pair_participation", participation);
export const listWeeks = () => rows("week_participation", weekParticipation);

/** The database records who asks for this, so only ask to make the file. */
export const exportParticipation = () =>
  rows("export_participation", exportedPair);
