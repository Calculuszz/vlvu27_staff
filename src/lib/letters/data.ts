import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { envelope, letter } from "./schema";

async function call<T>(name: string, schema: z.ZodType<T>, args?: object) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = schema.safeParse(data);
  // Zod's own error could carry what people wrote into the logs.
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** Every envelope the visitor sent or got, newest first. */
export const listLetters = () => call("my_letters", z.array(envelope));

/** One letter, or nothing when it is not the visitor's. Does not open it. */
export async function readLetter(id: string) {
  if (!z.guid().safeParse(id).success) return;
  return (await call("read_letter", z.array(letter), { letter_id: id }))[0];
}

/** When the real names open, or null while HR has not said. */
export const getRevealDate = () => call("reveal_date", z.string().nullable());
