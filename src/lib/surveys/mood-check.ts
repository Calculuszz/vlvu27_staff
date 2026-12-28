import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { surveyInput } from "./schema";

const dayFormat = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const weekdayFormat = new Intl.DateTimeFormat("th-TH", {
  weekday: "long",
  timeZone: "UTC",
});

const currentSurvey = z
  .object({
    id: z.string(),
    closes_on: z.string(),
    closes_at: z.string(),
    status: z.enum(["open", "closed"]),
    questions: surveyInput.shape.questions,
    answered: z.boolean(),
    remind: z.boolean(),
    next_opens_on: z.string().nullable(),
  })
  .transform((survey) => {
    const day = new Date(survey.closes_on);
    const time = survey.closes_at.slice(0, 5).replace(":", ".");
    return {
      id: survey.id,
      status: survey.status,
      questions: survey.questions,
      answered: survey.answered,
      /** True when the pop-up is due: once per round, and once more if skipped. */
      remind: survey.remind,
      /** The day it closes, such as "วันศุกร์". */
      weekday: weekdayFormat.format(day),
      closes: `${weekdayFormat.format(day)}ที่ ${dayFormat.format(day)} ${time} น.`,
      nextOpens:
        survey.next_opens_on &&
        dayFormat.format(new Date(survey.next_opens_on)),
    };
  });

export type CurrentSurvey = z.infer<typeof currentSurvey>;

/** Returns "signed-out", or null when there has not been a round yet. */
export async function getCurrentSurvey(): Promise<
  CurrentSurvey | "signed-out" | null
> {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return "signed-out";

  const { data, error } = await supabase.rpc("current_survey");
  if (error) throw new Error(`current_survey failed: ${error.code}`);
  return z.array(currentSurvey).parse(data)[0] ?? null;
}
