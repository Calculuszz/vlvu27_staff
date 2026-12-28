"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  type Answer,
  isAnswered,
  MAX_TEXT,
  pickedBattery,
  type SurveyAnswers,
} from "@/lib/surveys/answers";
import { imageUrl } from "@/lib/surveys/image-url";
import type { Question } from "@/lib/surveys/schema";
import { ErrorText, mainButton } from "../admin/surveys/ui";
import { submitMoodCheck } from "./actions";
import { Done } from "./done";

const focusRing =
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy";
const quietButton =
  "min-h-12 bg-[url(/textures/crayon-underline.png)] bg-size-[calc(100%-20px)_9px] bg-position-[center_bottom_4px] bg-no-repeat px-3 font-bold disabled:opacity-60";

type AnswerProps<Q extends Question = Question> = {
  question: Q;
  answer: Answer | undefined;
  onChange: (answer: Answer) => void;
};

function Chip({
  children,
  ...input
}: React.ComponentProps<"input"> & { checked: boolean }) {
  return (
    <label
      className={`flex min-h-[52px] min-w-[52px] cursor-pointer items-center justify-center gap-1.5 rounded-card px-[18px] py-[13px] leading-6 ${focusRing} ${
        input.checked
          ? "font-bold surface-label-sun"
          : "font-semibold surface-label-plain"
      }`}
    >
      <input {...input} className="sr-only" />
      {input.checked && (
        <Image
          src="/textures/crayon-check.png"
          alt=""
          width={20}
          height={18}
          className="shrink-0"
        />
      )}
      {children}
    </label>
  );
}

function PictureAnswer({
  question,
  answer,
  onChange,
}: AnswerProps<Extract<Question, { type: "image" }>>) {
  const batteries = question.options.every((option) =>
    option.image.startsWith("battery-"),
  );
  return (
    <div
      className={
        batteries
          ? "flex justify-between"
          : "grid grid-cols-2 gap-4 sm:grid-cols-3"
      }
    >
      {question.options.map((option) => {
        const checked = answer === option.id;
        return (
          <label
            key={option.id}
            className={`flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 rounded-control text-center text-sm leading-[22px] ${focusRing} ${checked ? "font-bold" : ""}`}
          >
            <input
              type="radio"
              name={question.id}
              checked={checked}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            <span
              className={`relative grid place-items-center ${batteries ? "h-[122px] w-full max-w-[84px]" : "h-36 w-full"}`}
            >
              {checked && (
                <Image
                  src="/textures/crayon-circle.png"
                  alt=""
                  width={84}
                  height={122}
                  className="absolute inset-0 size-full object-contain"
                />
              )}
              <Image
                src={imageUrl(option.image)}
                alt=""
                width={96}
                height={96}
                unoptimized
                loading="eager"
                className={
                  batteries
                    ? "h-24 w-auto drop-shadow-[0_1px_1px_#3a223047]"
                    : "h-28 w-4/5 object-contain"
                }
              />
            </span>
            <span className="max-w-full wrap-break-word">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}

function AnswerField({
  question,
  answer,
  onChange,
  labelId,
  errorId,
}: AnswerProps & { labelId: string; errorId?: string }) {
  if (question.type === "text") {
    return (
      <div>
        <textarea
          aria-labelledby={labelId}
          aria-describedby={errorId}
          aria-invalid={Boolean(errorId)}
          value={typeof answer === "string" ? answer : ""}
          maxLength={MAX_TEXT}
          rows={4}
          className="block w-full resize-none surface-outline bg-surface px-3.5 py-3 outline-none"
          onChange={(event) => onChange(event.target.value)}
        />
        <p className="mt-1 text-sm leading-[22px] text-ink-muted">
          ไม่ต้องใส่ชื่อหรือข้อมูลที่บอกได้ว่าเป็นใคร
        </p>
      </div>
    );
  }

  const multiple = question.type === "choice" && question.multiple;
  const picked = Array.isArray(answer) ? answer : [];
  return (
    <fieldset aria-labelledby={labelId} aria-describedby={errorId}>
      {question.type === "image" && (
        <PictureAnswer
          question={question}
          answer={answer}
          onChange={onChange}
        />
      )}
      {question.type === "choice" && (
        <div className="flex flex-wrap gap-1.5">
          {question.options.map(({ id, label }) => (
            <Chip
              key={id}
              type={multiple ? "checkbox" : "radio"}
              name={question.id}
              checked={multiple ? picked.includes(id) : answer === id}
              onChange={() => {
                if (!multiple) return onChange(id);
                onChange(
                  picked.includes(id)
                    ? picked.filter((other) => other !== id)
                    : [...picked, id],
                );
              }}
            >
              {label}
            </Chip>
          ))}
        </div>
      )}
      {question.type === "score" && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: question.max }, (_, index) => index + 1).map(
              (score) => (
                <Chip
                  key={score}
                  type="radio"
                  name={question.id}
                  checked={answer === score}
                  onChange={() => onChange(score)}
                >
                  {score}
                </Chip>
              ),
            )}
          </div>
          <p className="mt-2 text-sm leading-[22px] text-ink-muted">
            1 คือน้อยที่สุด {question.max} คือมากที่สุด
          </p>
        </>
      )}
    </fieldset>
  );
}

export type MoodCheckFormProps = {
  id: string;
  questions: Question[];
  closes: string;
  nextOpens: string | null;
  /** True in the pop-up, which has less room than the page. */
  sheet?: boolean;
  onClose?: () => void;
};

export function MoodCheckForm({
  id,
  questions,
  closes,
  nextOpens,
  sheet = false,
  onClose,
}: MoodCheckFormProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<SurveyAnswers>({});
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [sending, startSending] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Each question replaces the last, so tell screen readers where they are.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step, sent]);

  if (sent) {
    return (
      <Done
        battery={pickedBattery(questions, answers)}
        nextOpens={nextOpens}
        onClose={onClose}
        headingRef={heading}
      />
    );
  }

  const question = questions[step]!;
  const last = step === questions.length - 1;
  const labelId = `question-${question.id}`;
  const errorId = error && `${labelId}-error`;

  function goTo(next: number) {
    moved.current = true;
    setError(undefined);
    setStep(next);
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (question.required && !isAnswered(answers[question.id])) {
      setError(question.type === "text" ? "พิมพ์คำตอบก่อน" : "เลือกคำตอบก่อน");
      return;
    }
    if (!last) return goTo(step + 1);

    setError(undefined);
    startSending(async () => {
      const given = Object.entries(answers).filter(([, a]) => isAnswered(a));
      try {
        const problem = await submitMoodCheck(id, Object.fromEntries(given));
        if (problem) return setError(problem);
        moved.current = true;
        setSent(true);
      } catch {
        setError("เชื่อมต่อไม่ได้ คำตอบยังอยู่ในหน้านี้ ลองส่งอีกครั้ง");
      }
    });
  }

  const Heading = sheet ? "h2" : "h1";
  const field = (
    <AnswerField
      key={question.id}
      question={question}
      answer={answers[question.id]}
      labelId={labelId}
      errorId={errorId}
      onChange={(answer) => {
        setError(undefined);
        setAnswers((current) => ({ ...current, [question.id]: answer }));
      }}
    />
  );

  return (
    <form
      noValidate
      onSubmit={submit}
      className={`flex flex-1 flex-col ${sheet ? "gap-5" : "gap-8"}`}
    >
      <div>
        <p className="text-sm leading-[22px] text-ink-muted">
          {sheet && "Mood Check "}ข้อ {step + 1} จาก {questions.length}
          {!question.required && " (ข้ามได้)"}
        </p>
        <Heading
          ref={heading}
          id={labelId}
          tabIndex={-1}
          className={`font-bold wrap-break-word outline-none ${
            sheet ? "text-[25px] leading-[38px]" : "text-[34px] leading-[48px]"
          }`}
        >
          {question.prompt}
        </Heading>
      </div>

      {question.type === "image" && !sheet ? (
        <div className="relative -mx-4 py-9">
          <div className="absolute inset-y-0 -right-10 -left-10 -rotate-1 surface-paper-mist" />
          <div className="relative">{field}</div>
        </div>
      ) : (
        field
      )}

      <div role="alert">
        {error && <ErrorText id={errorId}>{error}</ErrorText>}
      </div>
      {!sheet && question.type !== "text" && (
        <p className="text-center">ไม่มีคำตอบที่ถูกหรือผิด</p>
      )}

      <div className="mt-auto flex flex-col items-center">
        {last && (
          <p className="mb-3 text-center text-sm leading-[22px]">
            คำตอบไม่ผูกกับชื่อของคุณ แต่เราเก็บฝ่ายไว้และแสดงผลแยกตามฝ่าย ถ้ามีคนตอบน้อย
            ผู้ดูแลอาจเดาได้ว่าเป็นคำตอบของใคร ส่งแล้วแก้ไม่ได้
          </p>
        )}
        <button
          type="submit"
          disabled={sending}
          className={`${mainButton} w-full`}
        >
          {sending ? "กำลังส่ง…" : last ? "ส่งคำตอบ" : "ข้อต่อไป"}
        </button>
        <p className="mt-2.5 text-sm leading-[22px] text-ink-muted">
          ปิดรับ{closes}
        </p>
        <div className="mt-1 flex gap-4">
          {step > 0 && (
            <button
              type="button"
              disabled={sending}
              className={quietButton}
              onClick={() => goTo(step - 1)}
            >
              ข้อก่อนหน้า
            </button>
          )}
          {onClose && (
            <button
              type="button"
              disabled={sending}
              className={quietButton}
              onClick={onClose}
            >
              ไว้ทีหลัง
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
