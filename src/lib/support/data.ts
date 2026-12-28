import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { channels, topics } from "./schema";

const dayFormat = new Intl.DateTimeFormat("th-TH", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
/** "จันทร์ 11 ม.ค." */
function dayName(date: string) {
  const parts = dayFormat.formatToParts(new Date(date));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${part("weekday")?.replace(/^วัน/, "")} ${part("day")} ${part("month")}`;
}

const openRequest = z
  .object({
    topic: z.enum(topics.map(({ id }) => id)),
    channel: z.enum(channels.map(({ id }) => id)),
    contact: z.string(),
    details: z.string().nullable(),
    requested_on: z.string(),
    due_on: z.string(),
  })
  .transform(({ requested_on, due_on, details, ...request }) => ({
    ...request,
    details: details ?? "",
    requested: dayName(requested_on),
    due: dayName(due_on),
  }));

export type OpenRequest = z.infer<typeof openRequest>;

/** Returns "signed-out", or null when this person has no open request. */
export async function getMySupportRequest() {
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
  return parsed.data[0] ?? null;
}
