import { z } from "zod";
import type { Question } from "./schema";

export const MAX_TEXT = 500;
export const MAX_OTHER = 100;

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

/** Where the text typed for "อื่น ๆ" is kept among the answers. */
export const otherKey = (questionId: string) => `${questionId}:other`;

/** Mirrors private.is_other_option in supabase/migrations. */
const isOther = (option: { label: string }) =>
  option.label.trim().startsWith("อื่น");

/** True when "อื่น ๆ" is picked, so there is something to type. */
export function pickedOther(question: Question, answer: Answer | undefined) {
  return (
    question.type === "choice" &&
    question.options.some(
      (option) =>
        isOther(option) &&
        (Array.isArray(answer)
          ? answer.includes(option.id)
          : answer === option.id),
    )
  );
}

/** Leaves out what was skipped, and a text whose "อื่น ๆ" is not picked now. */
export function answersToSend(questions: Question[], answers: SurveyAnswers) {
  const unused = questions
    .filter((question) => !pickedOther(question, answers[question.id]))
    .map((question) => otherKey(question.id));
  return Object.fromEntries(
    Object.entries(answers).filter(
      ([key, answer]) => isAnswered(answer) && !unused.includes(key),
    ),
  );
}
