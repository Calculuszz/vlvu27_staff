import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { person, receivedThanks, reportedThanks } from "./schema";

async function call<T>(name: string, shape: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = shape.safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

async function isSignedIn() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data);
}

/** The messages to the visitor, or null when nobody is signed in. */
export async function listMyThanks() {
  if (!(await isSignedIn())) return null;
  return call("my_thanks", z.array(receivedThanks));
}

/** What the form needs, or null when nobody is signed in. */
export async function getThanksForm() {
  if (!(await isSignedIn())) return null;
  // The pass is fetched now and not when sending, so nothing ties this account
  // to a message without a name.
  const [everyone, pass] = await Promise.all([
    call("thanks_people", z.array(person)),
    call("feedback_pass", z.uuid()),
  ]);
  return {
    pass,
    myName: everyone.find((entry) => entry.is_me)?.name,
    people: everyone.filter((entry) => !entry.is_me),
  };
}

export const countThanks = () => call("count_thanks", z.number());

/** Reports nobody has looked at first. */
export const listReportedThanks = () =>
  call("list_reported_thanks", z.array(reportedThanks));
