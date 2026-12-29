"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import {
  Chip,
  ErrorText,
  Field,
  focusRing,
  quietButton,
} from "@/components/ui";
import { signedOut } from "@/lib/staff/messages";
import {
  type Answer,
  answersToSend,
  isAnswered,
  MAX_OTHER,
  MAX_TEXT,
  otherKey,
  pickedBattery,
  pickedOther,
  type SurveyAnswers,
} from "@/lib/surveys/answers";
import { imageUrl } from "@/lib/surveys/image-url";
import type { Question } from "@/lib/surveys/schema";
import { PrivacyNotice } from "../privacy";
import { submitMoodCheck } from "./actions";
import { Done } from "./done";
import { QuestionTimer } from "./timer";

type AnswerProps<Q extends Question = Question> = {
  question: Q;
  answer: Answer | undefined;
  onChange: (answer: Answer) => void;
};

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
      try {
        const problem = await submitMoodCheck(
          id,
          answersToSend(questions, answers),
        );
        if (problem) return setError(problem);
        moved.current = true;
        setSent(true);
      } catch {
        setError("เชื่อมต่อไม่ได้ คำตอบยังอยู่ในหน้านี้ ลองส่งอีกครั้ง");
      }
    });
  }

  const Heading = sheet ? "h2" : "h1";
  const answer = answers[question.id];
  const other = answers[otherKey(question.id)];
  function change(key: string, next: Answer) {
    setError(undefined);
    setAnswers((current) => ({ ...current, [key]: next }));
  }
  const field = (
    <AnswerField
      key={question.id}
      question={question}
      answer={answer}
      labelId={labelId}
      errorId={errorId}
      onChange={(next) => change(question.id, next)}
    />
  );

  return (
    <form
      noValidate
      onSubmit={submit}
      className={`flex flex-1 flex-col ${sheet ? "gap-5" : "gap-8"}`}
    >
      <div>
        <QuestionTimer key={question.id}>
          {sheet && "Mood Check "}ข้อ {step + 1} จาก {questions.length}
          {!question.required && " (ข้ามได้)"}
        </QuestionTimer>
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

      {pickedOther(question, answer) && (
        <div>
          <Field
            label="เรื่องอะไร (ไม่ใส่ก็ได้)"
            hint="อย่าใส่ชื่อหรือข้อมูลที่บอกได้ว่าเป็นใคร"
            value={typeof other === "string" ? other : ""}
            maxLength={MAX_OTHER}
            autoComplete="off"
            onChange={(event) =>
              change(otherKey(question.id), event.target.value)
            }
          />
        </div>
      )}
      <div role="alert">
        {error && error !== signedOut && (
          <ErrorText id={errorId}>{error}</ErrorText>
        )}
      </div>
      {error === signedOut && (
        <SessionExpired onClose={() => setError(undefined)} />
      )}
      {!sheet && question.type !== "text" && (
        <p className="text-center">ไม่มีคำตอบที่ถูกหรือผิด</p>
      )}

      <div className="mt-auto flex flex-col items-center">
        {last && (
          <>
            <PrivacyNotice
              form="moodCheck"
              className="-mx-2 mb-3 self-stretch px-6"
            />
            <p className="mb-3 text-sm leading-[22px]">ส่งแล้วแก้ไม่ได้</p>
          </>
        )}
        <SendButton sending={sending}>{last ? "ส่งคำตอบ" : "ข้อต่อไป"}</SendButton>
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
