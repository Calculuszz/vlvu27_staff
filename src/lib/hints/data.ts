import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { myHint, partnerHint, questions } from "./schema";

async function call<T>(name: string, schema: z.ZodType<T>, args?: object) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = schema.safeParse(data);
  // Not the parsing error, which would repeat what people wrote.
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

const allFour = <T extends z.ZodType>(hint: T) =>
  z.array(hint).length(questions.length);

/**
 * The hints of the partner in this pair, or nothing when the pair is over. What
 * is in one that was not opened stays in the database.
 */
export async function getPartnerHints(pair: string) {
  const hints = await call(
    "partner_hints",
    z.union([allFour(partnerHint), z.array(partnerHint).length(0)]),
    { pair_id: pair },
  );
  return hints.length > 0 ? hints : undefined;
}

/** What the visitor wrote for their partners. */
export const getMyHints = () => call("my_hints", allFour(myHint));
