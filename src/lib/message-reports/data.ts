import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { messageReport } from "./schema";

async function call<T>(name: string, shape: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = shape.safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** What waits first, the oldest on top. Only for Buddy–Budder admins. */
export const listReports = () => call("list_reports", z.array(messageReport));

export const countWaitingReports = () =>
  call("count_waiting_reports", z.number());
