import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { withNoDepartment } from "./receivers";
import { person, receivedThanks, reportedThanks, sentThanks } from "./schema";

async function call<T>(name: string, shape: z.ZodType<T>, args = {}) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = shape.safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** The ID of the visitor, or nothing when nobody is signed in. */
async function getAccount() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub;
}

/** The messages to the visitor, or null when nobody is signed in. */
export async function listMyThanks() {
  if (!(await getAccount())) return null;
  return call("my_thanks", z.array(receivedThanks));
}

/** What the visitor sent with their name, or null when nobody is signed in. */
export async function listSentThanks() {
  const account = await getAccount();
  if (!account) return null;
  return {
    account,
    signed: await call("list_sent_thanks", z.array(sentThanks)),
  };
}

/** The JPEG in a message, or null when there is none the visitor may see. */
export async function getThanksPicture(id: string) {
  if (!(await getAccount())) return null;
  const picture = await call("thanks_picture", z.string().nullable(), {
    thanks_id: id,
  });
  return picture && Buffer.from(picture, "base64");
}

/** What the form needs, or null when nobody is signed in. */
export async function getThanksForm() {
  const account = await getAccount();
  if (!account) return null;
  // The pass is fetched now and not when sending, so nothing ties this account
  // to a message without a name.
  const [everyone, departments, pass] = await Promise.all([
    call("thanks_people", z.array(person)),
    call("thanks_departments", z.array(z.string())),
    call("feedback_pass", z.uuid()),
  ]);
  const people = everyone.filter((entry) => !entry.is_me);
  return {
    account,
    pass,
    myName: everyone.find((entry) => entry.is_me)?.name,
    people,
    departments: withNoDepartment(departments, people),
  };
}

export const countThanks = () => call("count_thanks", z.number());

/** Reports nobody has looked at first. */
export const listReportedThanks = () =>
  call("list_reported_thanks", z.array(reportedThanks));
