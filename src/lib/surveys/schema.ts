import { z } from "zod";

export const MAX_QUESTIONS = 3;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

const id = z.string().min(1);
const prompt = z
  .string()
  .trim()
  .min(1, "กรอกคำถาม")
  .max(200, "คำถามยาวได้ไม่เกิน 200 ตัวอักษร");
const required = z.boolean();
const label = z
  .string()
  .trim()
  .min(1, "กรอกข้อความของตัวเลือก")
  .max(80, "ตัวเลือกยาวได้ไม่เกิน 80 ตัวอักษร");

const question = z.discriminatedUnion("type", [
  z.object({
    id,
    type: z.literal("score"),
    prompt,
    required,
    max: z.union([z.literal(5), z.literal(10)]),
  }),
  z.object({
    id,
    type: z.literal("image"),
    prompt,
    required,
    options: z
      .array(
        z.object({
          id,
          label,
          /** A file in the survey-images bucket, or a built-in battery picture. */
          image: z
            .string()
            .regex(
              /^(battery-[1-5]|[0-9a-f-]{36}\.(png|jpg|webp))$/,
              "เลือกรูปภาพ",
            ),
        }),
      )
      .min(MIN_OPTIONS)
      .max(MAX_OPTIONS),
  }),
  z.object({
    id,
    type: z.literal("choice"),
    prompt,
    required,
    multiple: z.boolean(),
    options: z.array(z.object({ id, label })).min(MIN_OPTIONS).max(MAX_OPTIONS),
  }),
  z.object({ id, type: z.literal("text"), prompt, required }),
]);

/** Mirrors private.valid_survey_questions in supabase/migrations. */
export const surveyInput = z
  .object({
    opensOn: z.iso.date("เลือกวันเปิด"),
    closesOn: z.iso.date("เลือกวันปิด"),
    closesAt: z.iso.time({ precision: -1, error: "เลือกเวลาปิด" }),
    questions: z
      .array(question)
      .min(1, "เพิ่มคำถามอย่างน้อย 1 ข้อ")
      .max(MAX_QUESTIONS),
  })
  .refine(
    // The survey opens at midnight, so it cannot close at that same moment.
    ({ opensOn, closesOn, closesAt }) =>
      `${closesOn} ${closesAt}` > `${opensOn} 00:00`,
    {
      path: ["closesOn"],
      message: "วันปิดต้องไม่มาก่อนวันเปิด",
      when: ({ value }) => {
        const dates = value as { opensOn?: string; closesOn?: string };
        return Boolean(dates.opensOn && dates.closesOn);
      },
    },
  );

export type SurveyInput = z.infer<typeof surveyInput>;
export type Question = SurveyInput["questions"][number];
export type QuestionType = Question["type"];
