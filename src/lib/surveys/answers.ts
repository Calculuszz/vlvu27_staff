import { z } from "zod";
import type { Question } from "./schema";

export const MAX_TEXT = 500;

/** Answers by question ID. The database checks them against the questions. */
export const surveyAnswers = z.record(
  z.string(),
  z.union([z.number(), z.string(), z.array(z.string())]),
);

export type SurveyAnswers = z.infer<typeof surveyAnswers>;
export type Answer = SurveyAnswers[string];

export function isAnswered(answer: Answer | undefined) {
  if (typeof answer === "string") return answer.trim() !== "";
  return Array.isArray(answer) ? answer.length > 0 : answer !== undefined;
}

/** The built-in battery someone picked, such as "battery-1". */
export function pickedBattery(questions: Question[], answers: SurveyAnswers) {
  for (const question of questions) {
    if (question.type !== "image") continue;
    const image = question.options.find(
      (option) => option.id === answers[question.id],
    )?.image;
    if (image?.startsWith("battery-")) return image;
  }
}
