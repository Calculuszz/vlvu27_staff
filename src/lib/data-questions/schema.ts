import { z } from "zod";

export const MAX_QUESTION = 1000;
export const MAX_ANSWER = 2000;

/** Mirrors the checks in the ask_data_question database function. */
export const questionInput = z.object({
  id: z.uuid(),
  question: z.string().trim().min(1).max(MAX_QUESTION),
});

export type QuestionInput = z.infer<typeof questionInput>;

/** Mirrors the checks in the answer_data_question database function. */
export const answerInput = z.object({
  id: z.uuid(),
  answer: z.string().trim().min(1).max(MAX_ANSWER),
});

export type AnswerInput = z.infer<typeof answerInput>;
