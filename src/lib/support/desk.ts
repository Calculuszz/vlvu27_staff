import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { dayName, moment, shortDay } from "./days";
import { channels, topics } from "./schema";

const channel = z.enum(channels.map(({ id }) => id));

const duty = z.object({
  duty: z.enum(["main", "backup"]),
  waiting: z.number(),
  overdue: z.number(),
});

function dueText(due: string, daysLeft: number) {
  if (daysLeft < 0) return `เกินกำหนด ${-daysLeft} วัน`;
  if (daysLeft === 0) return "วันนี้";
  return daysLeft === 1 ? "พรุ่งนี้" : dayName(due);
}

const deskRequest = z
  .object({
    id: z.string(),
    topic: z.enum(topics.map(({ id }) => id)),
    channel,
    status: z.enum(["waiting", "caring", "closed"]),
    handler: z.string().nullable(),
    mine: z.boolean(),
    due_on: z.string(),
    days_left: z.number(),
    contacted_on: z.string().nullable(),
    delete_on: z.string().nullable(),
    changed: z.boolean(),
  })
  .transform(({ due_on, days_left, contacted_on, delete_on, ...request }) => ({
    ...request,
    due: dueText(due_on, days_left),
    overdue: request.status === "waiting" && days_left < 0,
    contacted: contacted_on && shortDay(contacted_on),
    deleted: delete_on && shortDay(delete_on),
  }));

export type DeskRequest = z.infer<typeof deskRequest>;

const supportView = z
  .object({
    id: z.number(),
    viewer: z.string(),
    channel,
    viewed_at: z.string(),
  })
  .transform(({ viewed_at, ...view }) => ({ ...view, at: moment(viewed_at) }));

export type SupportView = z.infer<typeof supportView>;

async function rows<T>(name: string, row: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = z.array(row).safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** What waits for one of the two people in HR, or null for everyone else. */
export async function getSupportDuty() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return null;
  return (await rows("my_support_duty", duty))[0] ?? null;
}

/** Without contacts: those are only read one at a time, and recorded. */
export const listSupportRequests = () =>
  rows("list_support_requests", deskRequest);

export const listSupportViews = () => rows("list_support_views", supportView);
