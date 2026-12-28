import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { type Question, surveyInput } from "./schema";

/** Mirrors private.results_ready in supabase/migrations. */
export const MIN_RESPONSES = 5;
/** How many rounds fit in the trend. */
const TREND_ROUNDS = 8;

const tallies = z.record(
  z.string(),
  z.object({
    answered: z.number(),
    /** By option ID or score. Options nobody picked are left out. */
    counts: z.record(z.string(), z.number()).default({}),
    texts: z.array(z.string()).default([]),
  }),
);
const round = z
  .object({
    round: z.number(),
    response_count: z.number().nullable(),
    questions: surveyInput.shape.questions,
    results: tallies.nullable(),
    /** Only the departments that can be shown, without short texts. */
    departments: z.array(
      z.object({ name: z.string(), responses: z.number(), results: tallies }),
    ),
  })
  .transform(({ response_count, ...rest }) => ({
    ...rest,
    responses: response_count,
  }));

export type RoundResults = z.infer<typeof round>;
export type QuestionResult = NonNullable<RoundResults["results"]>[string];

/** Every closed round, newest first. The database hides the small ones. */
export async function listResults() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("survey_results");
  if (error) throw new Error(`survey_results failed: ${error.code}`);
  return z.array(round).parse(data);
}

/** The same round as answered by one department, or hidden if it is not shown. */
export function forDepartment(round: RoundResults, name: string): RoundResults {
  const department = round.departments.find((d) => d.name === name);
  return {
    ...round,
    responses: department?.responses ?? null,
    results: department?.results ?? null,
  };
}

export type Level = {
  key: string;
  value: number;
  label: string;
  image?: string;
};

/** The steps of a question that runs from low to high, or null for others. */
export function levelsOf(question: Question): Level[] | null {
  if (question.type === "score") {
    return Array.from({ length: question.max }, (_, index) => ({
      key: String(index + 1),
      value: index + 1,
      label: String(index + 1),
    }));
  }
  if (question.type !== "image") return null;
  const levels = question.options.map(({ id, label, image }) => ({
    key: id,
    value: Number(/^battery-(\d)$/.exec(image)?.[1]),
    label,
    image,
  }));
  return levels.every(({ value }) => value) ? levels : null;
}

export type TrendPoint = {
  round: number;
  responses: number | null;
  /** Null when the round is hidden or did not ask this question. */
  average: number | null;
};

/** The average answer to the same question in the latest rounds, oldest first. */
export function trendOf(question: Question, rounds: RoundResults[]) {
  return rounds
    .slice(0, TREND_ROUNDS)
    .reverse()
    .map(({ round, responses, questions, results }): TrendPoint => {
      // Rounds made by hand get new question IDs, so compare the wording.
      const same = questions.find(
        (other) =>
          other.type === question.type &&
          other.prompt === question.prompt &&
          (other.type !== "score" ||
            question.type !== "score" ||
            other.max === question.max),
      );
      const result = same && results?.[same.id];
      const levels = same && levelsOf(same);
      if (!result || !levels || result.answered === 0) {
        return { round, responses, average: null };
      }
      const total = levels.reduce(
        (sum, { key, value }) => sum + value * (result.counts[key] ?? 0),
        0,
      );
      return { round, responses, average: total / result.answered };
    });
}
