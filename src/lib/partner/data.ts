import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { partnerProfile } from "./schema";

/**
 * The partners of the visitor: nobody, one, or a budder and a buddy. The database
 * leaves out what is still secret, so everything in here may be shown.
 */
export async function listPartners() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_partner_profiles");
  if (error) throw new Error(`my_partner_profiles failed: ${error.code}`);
  const parsed = z.array(partnerProfile).safeParse(data);
  // Not the parsing error, which would repeat what the row says.
  if (!parsed.success)
    throw new Error("my_partner_profiles returned unknown data");
  return parsed.data;
}
