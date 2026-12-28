import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { shortDay, weekOf } from "@/lib/support/days";

const dataQuestion = z
  .object({
    id: z.string(),
    question: z.string(),
    asked_on: z.string(),
    answer: z.string().nullable(),
    answered_on: z.string().nullable(),
  })
  .transform(({ id, question, asked_on, answer, answered_on }) => ({
    id,
    question,
    asked: shortDay(asked_on),
    week: weekOf(asked_on),
    answer,
    answered: answered_on && shortDay(answered_on),
  }));

export type DataQuestion = z.infer<typeof dataQuestion>;

async function list(name: "my_data_questions" | "list_data_questions") {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  // Zod's own error could carry what people wrote into the logs.
  const parsed = z.array(dataQuestion).safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** This person's own questions, newest first, or null when signed out. */
export async function listMyDataQuestions() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  return session && list("my_data_questions");
}

/** For the admins: oldest first. Nothing says who asked. */
export const listDataQuestions = () => list("list_data_questions");
