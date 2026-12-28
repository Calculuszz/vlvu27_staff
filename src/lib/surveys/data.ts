import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { surveyInput } from "./schema";

const survey = z.object({
  id: z.string(),
  round: z.number(),
  opens_on: z.string(),
  closes_on: z.string(),
  /** Postgres sends seconds too; the form and the pages use HH:MM. */
  closes_at: z.string().transform((time) => time.slice(0, 5)),
  status: z.enum(["scheduled", "open", "closed"]),
  response_count: z.number(),
});
const summary = survey.extend({ question_count: z.number() });
const detail = survey.extend({ questions: surveyInput.shape.questions });

export type SurveyStatus = z.infer<typeof survey>["status"];

/** Decides what to show. The database functions check the role again. */
export async function isCareAdmin() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const roles: unknown = data?.claims.app_metadata?.roles;
  return Array.isArray(roles) && roles.includes("care_admin");
}

export async function listSurveys() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_surveys");
  if (error) throw new Error(`list_surveys failed: ${error.code}`);
  return z.array(summary).parse(data);
}

export async function getSurvey(id: string) {
  if (!z.guid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_survey", { survey_id: id });
  if (error) throw new Error(`get_survey failed: ${error.code}`);
  return z.array(detail).parse(data)[0] ?? null;
}
