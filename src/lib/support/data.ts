import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dayName } from "./days";
import { channels, topics } from "./schema";

const openRequest = z
  .object({
    topic: z.enum(topics.map(({ id }) => id)),
    channel: z.enum(channels.map(({ id }) => id)),
    contact: z.string(),
    details: z.string().nullable(),
    requested_on: z.string(),
    due_on: z.string(),
    opened_on: z.string().nullable(),
    contacted_on: z.string().nullable(),
    overdue: z.boolean(),
  })
  .transform(
    ({
      requested_on,
      due_on,
      opened_on,
      contacted_on,
      details,
      ...request
    }) => ({
      ...request,
      details: details ?? "",
      requested: dayName(requested_on),
      due: dayName(due_on),
      opened: opened_on && dayName(opened_on),
      contacted: contacted_on && dayName(contacted_on),
    }),
  );

export type OpenRequest = z.infer<typeof openRequest>;

/**
 * Returns "signed-out", null when this person has no open request, or
 * "not-ready" when they have none and nobody in HR could answer a new one.
 */
export async function getMySupportRequest(): Promise<
  OpenRequest | "signed-out" | "not-ready" | null
> {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return "signed-out";

  const { data, error } = await supabase.rpc("my_support_request");
  if (error) throw new Error(`my_support_request failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = z.array(openRequest).safeParse(data);
  if (!parsed.success) {
    throw new Error("my_support_request returned unknown data");
  }
  return parsed.data[0] ?? ((await isSupportReady()) ? null : "not-ready");
}

/** Whether both people in HR who answer requests are set up. */
export async function isSupportReady() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("support_is_ready");
  if (error) throw new Error(`support_is_ready failed: ${error.code}`);
  return data === true;
}
