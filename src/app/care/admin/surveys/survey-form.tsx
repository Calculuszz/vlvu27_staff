"use client";

import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { Field, mainButton, plainButton, Tag } from "@/components/ui";
import { imageUrl } from "@/lib/surveys/image-url";
import {
  MAX_OPTIONS,
  MAX_QUESTIONS,
  MIN_OPTIONS,
  type Question,
  type QuestionType,
  type SurveyInput,
  surveyInput,
} from "@/lib/surveys/schema";
import { saveSurvey } from "./actions";
import { ImagePicker } from "./image-picker";
import { PageHeader } from "./ui";

const typeLabels: Record<QuestionType, string> = {
  score: "คะแนน",
  image: "รูปภาพ",
  choice: "ตัวเลือก",
  text: "ข้อความสั้น",
};
const batteryLabels = ["แบตหมด", "เหลือน้อย", "พอไหว", "ยังดี", "เต็มเปี่ยม"];

const quietButton =
  "min-h-11 rounded-control px-3 font-bold text-navy hover:bg-accent-soft disabled:text-ink-muted disabled:hover:bg-transparent";

type Errors = Record<string, string>;
type Option = { id: string; label: string; image: string };
/**
 * Changes the question as it is by then. A picture arrives a while after it was
 * chosen, and must not bring back what the question was at that time.
 */
type ChangeQuestion = (change: (question: Question) => Question) => void;

function findErrors(survey: SurveyInput) {
  const errors: Errors = {};
  for (const issue of surveyInput.safeParse(survey).error?.issues ?? []) {
    errors[issue.path.join(".")] ??= issue.message;
  }
  return errors;
}

function emptyOption(): Option {
  return { id: crypto.randomUUID(), label: "", image: "" };
}

/** Starts a question of the given type, keeping what every type shares. */
function questionOfType(
  type: QuestionType,
  { id, prompt, required }: Pick<Question, "id" | "prompt" | "required">,
): Question {
  const base = { id, prompt, required };
  switch (type) {
    case "score":
      return { ...base, type, max: 5 };
    case "text":
      return { ...base, type };
    case "choice":
      return {
        ...base,
        type,
        multiple: false,
        options: [emptyOption(), emptyOption()],
      };
    case "image":
      return { ...base, type, options: [emptyOption(), emptyOption()] };
  }
}

function describe(question: Question) {
  const parts: string[] = [];
  if (question.type === "score") parts.push(`ให้คะแนน 1 ถึง ${question.max}`);
  if (question.type === "choice") {
    parts.push(
      `${question.options.length} ตัวเลือก`,
      question.multiple ? "เลือกได้หลายข้อ" : "เลือกได้ข้อเดียว",
    );
  }
  if (!question.required) parts.push("ไม่บังคับตอบ");
  return parts.join(" ");
}

function Check({ children, ...input }: React.ComponentProps<"input">) {
  return (
    <label className="flex min-h-11 items-center gap-2">
      <input {...input} className="size-5 accent-navy" />
      {children}
    </label>
  );
}

function OptionsEditor({
  question,
  path,
  errors,
  onChange,
}: {
  question: Extract<Question, { type: "image" | "choice" }>;
  path: string;
  errors: Errors;
  onChange: ChangeQuestion;
}) {
  // Choice options carry an unused image field that validation strips.
  const options = question.options as Option[];
  const setOptions = (change: (options: Option[]) => Option[]) =>
    onChange((current) =>
      "options" in current
        ? { ...current, options: change(current.options as Option[]) }
        : current,
    );

  return (
    <div className="flex flex-col gap-3">
      {question.type === "image" && (
        <button
          type="button"
          className={`${quietButton} self-start`}
          onClick={() =>
            setOptions(() =>
              batteryLabels.map((label, index) => ({
                id: crypto.randomUUID(),
                label,
                image: `battery-${index + 1}`,
              })),
            )
          }
        >
          ใช้ชุดรูปแบตเตอรี่ 5 ระดับ
        </button>
      )}
      <ul className="flex flex-col gap-3">
        {options.map((option, index) => {
          const name = `ตัวเลือกที่ ${index + 1}`;
          const change = (patch: Partial<Option>) =>
            setOptions((current) =>
              current.map((o) => (o.id === option.id ? { ...o, ...patch } : o)),
            );
          return (
            <li key={option.id} className="flex flex-wrap items-start gap-3">
              {question.type === "image" && (
                <ImagePicker
                  name={name}
                  image={option.image}
                  error={errors[`${path}.options.${index}.image`]}
                  onChange={(image) => change({ image })}
                />
              )}
              <div className="flex min-w-44 flex-1 flex-col items-start">
                <div className="flex w-full">
                  <Field
                    label={question.type === "image" ? `คำบรรยาย${name}` : name}
                    value={option.label}
                    maxLength={80}
                    error={errors[`${path}.options.${index}.label`]}
                    onChange={(event) => change({ label: event.target.value })}
                  />
                </div>
                {options.length > MIN_OPTIONS && (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() =>
                      setOptions((current) =>
                        current.filter((o) => o.id !== option.id),
                      )
                    }
                  >
                    ลบ{name}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {options.length < MAX_OPTIONS && (
        <button
          type="button"
          className={`${quietButton} self-start`}
          onClick={() => setOptions((current) => [...current, emptyOption()])}
        >
          เพิ่มตัวเลือก
        </button>
      )}
    </div>
  );
}

function QuestionEditor({
  question,
  path,
  errors,
  onChange,
}: {
  question: Question;
  path: string;
  errors: Errors;
  onChange: ChangeQuestion;
}) {
  return (
    <div className="mt-3 flex flex-col gap-4">
      <fieldset className="flex flex-wrap gap-x-5">
        <legend className="leading-6 font-bold">แบบคำถาม</legend>
        {(Object.keys(typeLabels) as QuestionType[]).map((type) => (
          <Check
            key={type}
            type="radio"
            name={`${question.id}-type`}
            checked={question.type === type}
            onChange={() =>
              onChange((current) => questionOfType(type, current))
            }
          >
            {typeLabels[type]}
          </Check>
        ))}
      </fieldset>
      <Field
        label="คำถาม"
        value={question.prompt}
        maxLength={200}
        error={errors[`${path}.prompt`]}
        onChange={(event) =>
          onChange((current) => ({ ...current, prompt: event.target.value }))
        }
      />
      {question.type === "score" && (
        <fieldset className="flex flex-wrap gap-x-5">
          <legend className="leading-6 font-bold">ช่วงคะแนน</legend>
          {([5, 10] as const).map((max) => (
            <Check
              key={max}
              type="radio"
              name={`${question.id}-max`}
              checked={question.max === max}
              onChange={() =>
                onChange((current) =>
                  current.type === "score" ? { ...current, max } : current,
                )
              }
            >
              1 ถึง {max}
            </Check>
          ))}
        </fieldset>
      )}
      {(question.type === "image" || question.type === "choice") && (
        <OptionsEditor
          question={question}
          path={path}
          errors={errors}
          onChange={onChange}
        />
      )}
      {question.type === "choice" && (
        <p className="text-sm leading-[22px] text-ink-muted">
          ตัวเลือกที่ขึ้นต้นด้วย “อื่น” เช่น “อื่น ๆ” จะมีช่องให้พิมพ์เพิ่มเมื่อถูกเลือก
        </p>
      )}
      {question.type === "text" && (
        <p className="text-sm leading-[22px] text-ink-muted">
          ผู้ตอบพิมพ์คำตอบเอง ควรเตือนในคำถามว่าไม่ต้องใส่ชื่อหรือข้อมูลที่ระบุตัวได้
        </p>
      )}
      <div className="flex flex-wrap gap-x-5">
        {question.type === "choice" && (
          <Check
            type="checkbox"
            checked={question.multiple}
            onChange={(event) =>
              onChange((current) =>
                current.type === "choice"
                  ? { ...current, multiple: event.target.checked }
                  : current,
              )
            }
          >
            เลือกได้หลายข้อ
          </Check>
        )}
        <Check
          type="checkbox"
          checked={question.required}
          onChange={(event) =>
            onChange((current) => ({
              ...current,
              required: event.target.checked,
            }))
          }
        >
          บังคับตอบ
        </Check>
      </div>
    </div>
  );
}

function QuestionCard({
  question,
  index,
  count,
  errors,
  locked,
  editing,
  onEdit,
  onChange,
  onMove,
  onRemove,
}: {
  question: Question;
  index: number;
  count: number;
  errors: Errors;
  locked: boolean;
  editing: boolean;
  onEdit: () => void;
  onChange: ChangeQuestion;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const name = `คำถามที่ ${index + 1}`;
  const path = `questions.${index}`;
  const details = describe(question);
  // A card with a mistake stays open so that its message can be seen.
  const open =
    editing || Object.keys(errors).some((key) => key.startsWith(`${path}.`));

  return (
    <li className="px-6 py-6 surface-paper even:sm:ml-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="flex min-w-40 flex-1 items-center gap-3 text-[19px] leading-8 font-bold">
          <span className="font-head text-[30px] leading-9 font-bold">
            <span className="sr-only">คำถามที่ </span>
            {index + 1}
          </span>
          <span className="min-w-0 break-words">
            {question.prompt || "คำถามใหม่"}
          </span>
        </h2>
        <div className="ml-auto flex items-center gap-3">
          <Tag>{typeLabels[question.type]}</Tag>
          {!locked && (
            <button
              type="button"
              aria-label={`แก้${name}`}
              aria-expanded={open}
              className="grid size-11 place-items-center rounded-control hover:bg-accent-soft"
              onClick={onEdit}
            >
              <Image src="/icons/pencil.svg" alt="" width={22} height={22} />
            </button>
          )}
        </div>
      </div>
      {!open && question.type === "image" && (
        <ul className="mt-2 flex flex-wrap gap-3.5 pl-7">
          {question.options.map((option) => (
            <li key={option.id}>
              <Image
                src={imageUrl(option.image)}
                alt={option.label}
                width={64}
                height={64}
                unoptimized
                className="h-16 w-auto object-contain"
              />
            </li>
          ))}
        </ul>
      )}
      {!open && details && (
        <p className="mt-1 text-sm leading-[22px] text-ink-muted">{details}</p>
      )}
      {open && (
        <>
          <QuestionEditor
            question={question}
            path={path}
            errors={errors}
            onChange={onChange}
          />
          <div className="mt-2 flex flex-wrap">
            <button
              type="button"
              className={quietButton}
              disabled={index === 0}
              onClick={() => onMove(index - 1)}
            >
              เลื่อนขึ้น
            </button>
            <button
              type="button"
              className={quietButton}
              disabled={index === count - 1}
              onClick={() => onMove(index + 1)}
            >
              เลื่อนลง
            </button>
            <button type="button" className={quietButton} onClick={onRemove}>
              ลบคำถามนี้
            </button>
          </div>
        </>
      )}
    </li>
  );
}

type SurveyFormProps = {
  id: string | null;
  heading: React.ReactNode;
  summary: string;
  initial: SurveyInput;
  /** True once someone has answered: only the dates can change then. */
  locked: boolean;
};

/**
 * Next.js hides a page on navigation and keeps its state. Leaving this form
 * discards it, so coming back always starts from the saved survey.
 */
export function SurveyForm(props: SurveyFormProps) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((current) => current + 1), []);
  return (
    <SurveyFields
      key={`${visit} ${JSON.stringify([props.initial, props.locked])}`}
      {...props}
    />
  );
}

function SurveyFields({
  id,
  heading,
  summary,
  initial,
  locked,
}: SurveyFormProps) {
  const [survey, setSurvey] = useState(initial);
  const [editingId, setEditingId] = useState<string>();
  const [attempted, setAttempted] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [saving, startSaving] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  // After the first attempt, each message goes away once its field is fixed.
  const errors = attempted ? findErrors(survey) : {};
  const formError =
    Object.keys(errors).length > 0
      ? (errors.questions ?? "แก้ช่องที่มีข้อความสีแดงก่อน ข้อมูลที่กรอกยังอยู่ครบ")
      : saveError;

  const update = (patch: Partial<SurveyInput>) =>
    setSurvey((current) => ({ ...current, ...patch }));
  const setQuestions = (change: (questions: Question[]) => Question[]) =>
    setSurvey((current) => ({
      ...current,
      questions: change(current.questions),
    }));

  function addQuestion() {
    const question = questionOfType("score", {
      id: crypto.randomUUID(),
      prompt: "",
      required: true,
    });
    setQuestions((questions) => [...questions, question]);
    setEditingId(question.id);
    // A new question starts out empty, which is not a mistake yet.
    setAttempted(false);
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = surveyInput.safeParse(survey);
    if (!parsed.success) {
      setAttempted(true);
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>("[aria-invalid=true]")
          ?.focus(),
      );
      return;
    }

    setSaveError(undefined);
    startSaving(async () => {
      try {
        setSaveError(await saveSurvey(id, parsed.data));
      } catch (error) {
        // redirect() after a successful save also arrives here.
        unstable_rethrow(error);
        setSaveError("เชื่อมต่อไม่ได้ ข้อมูลยังอยู่ในหน้านี้ ลองบันทึกอีกครั้ง");
      }
    });
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit}>
      <PageHeader summary={summary}>
        <button
          type="button"
          disabled={locked || survey.questions.length >= MAX_QUESTIONS}
          className={plainButton}
          onClick={addQuestion}
        >
          <Image src="/icons/plus.svg" alt="" width={24} height={24} />
          เพิ่มคำถาม
        </button>
        <button type="submit" disabled={saving} className={mainButton}>
          {saving ? "กำลังบันทึก…" : "บันทึกรอบ"}
        </button>
      </PageHeader>

      {formError && (
        <div
          role="alert"
          className="mt-4 flex gap-3 rounded-control border-2 border-danger bg-danger-soft px-4 py-3"
        >
          <Image
            src="/icons/warning.svg"
            alt=""
            width={22}
            height={22}
            className="mt-0.5 self-start"
          />
          <div>
            <p className="font-bold text-danger">ยังบันทึกไม่ได้</p>
            <p>{formError}</p>
          </div>
        </div>
      )}

      <div className="mt-5 grid items-start gap-x-9 gap-y-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {locked && (
            <p className="mb-3 rounded-control bg-accent-soft px-4 py-3">
              มีคนตอบแล้ว จึงแก้คำถามไม่ได้ แต่ยังแก้วันและเวลาได้
            </p>
          )}
          {survey.questions.length === 0 && (
            <p className="p-7 surface-paper">
              ยังไม่มีคำถาม กดเพิ่มคำถามเพื่อเริ่มข้อแรก
            </p>
          )}
          <ol className="flex flex-col gap-2">
            {survey.questions.map((question, index) => (
              <QuestionCard
                key={question.id}
                question={question}
                index={index}
                count={survey.questions.length}
                errors={errors}
                locked={locked}
                editing={editingId === question.id}
                onEdit={() =>
                  setEditingId((current) =>
                    current === question.id ? undefined : question.id,
                  )
                }
                onChange={(change) =>
                  setQuestions((questions) =>
                    questions.map((q) =>
                      q.id === question.id ? change(q) : q,
                    ),
                  )
                }
                onMove={(to) =>
                  setQuestions((questions) => {
                    const next = questions.filter((q) => q.id !== question.id);
                    next.splice(to, 0, question);
                    return next;
                  })
                }
                onRemove={() =>
                  setQuestions((questions) =>
                    questions.filter((q) => q.id !== question.id),
                  )
                }
              />
            ))}
          </ol>
        </div>

        <section className="relative max-w-sm rotate-1 pt-1">
          <Image
            src="/textures/washi.png"
            alt=""
            width={92}
            height={28}
            className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 -rotate-3 shadow-[0_2px_4px_#3a223047]"
          />
          <div className="flex flex-col gap-3 px-8 pt-6 pb-7 surface-paper-sun">
            <h2 className="text-[21px] leading-8 font-bold">{heading}</h2>
            <Field
              label="วันเปิด"
              type="date"
              value={survey.opensOn}
              error={errors.opensOn}
              onChange={(event) => update({ opensOn: event.target.value })}
            />
            <Field
              label="วันปิด"
              type="date"
              value={survey.closesOn}
              min={survey.opensOn || undefined}
              error={errors.closesOn}
              onChange={(event) => update({ closesOn: event.target.value })}
            />
            <Field
              label="เวลาปิด"
              type="time"
              value={survey.closesAt}
              error={errors.closesAt}
              onChange={(event) => update({ closesAt: event.target.value })}
            />
            <p className="text-sm leading-[22px]">
              เปิดรอบใหม่ทุก 2 สัปดาห์ และถามได้ไม่เกิน {MAX_QUESTIONS} ข้อ
            </p>
          </div>
        </section>
      </div>

      <Link
        href="/care/admin/surveys"
        className={`${quietButton} mt-6 inline-flex items-center`}
      >
        กลับโดยไม่บันทึก
      </Link>
    </form>
  );
}
