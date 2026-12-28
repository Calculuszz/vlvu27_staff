import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const pairRows = z.array(
  z.object({ id: z.string(), buddy_id: z.string(), budder_id: z.string() }),
);
export type PairRow = z.infer<typeof pairRows>[number];

/** The pairs that have not ended, oldest first. Only for Buddy–Budder admins. */
export async function listPairs() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_pairs");
  if (error) throw new Error(`list_pairs failed: ${error.code}`);
  return pairRows.parse(data);
}
