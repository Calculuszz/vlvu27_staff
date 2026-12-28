"use client";

import { useId, useState, useTransition } from "react";
import type { DataQuestion } from "@/lib/data-questions/data";
import { MAX_ANSWER } from "@/lib/data-questions/schema";
import { ErrorText, plainButton, Tag } from "../surveys/ui";
import { answerDataQuestion } from "./actions";

function Question({ item }: { item: DataQuestion }) {
  const [draft, setDraft] = useState(item.answer ?? "");
  const [editing, setEditing] = useState(!item.answer);
  const [problem, setProblem] = useState<string>();
  const [sending, startSending] = useTransition();
  const fieldId = useId();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) {
      setProblem("พิมพ์คำตอบก่อนส่ง");
      return;
    }
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await answerDataQuestion({ id: item.id, answer: draft });
      } catch {
        refused = "เน็ตหลุดระหว่างส่ง ลองอีกครั้ง";
      }
      startSending(() => {
        setProblem(refused);
        if (!refused) setEditing(false);
      });
    });
  }

  return (
    <li
      id={item.id}
      className={`px-7 py-6 ${item.answer ? "surface-paper-mist" : "surface-paper"}`}
    >
      <div className="-ml-1 flex flex-wrap items-center gap-x-3">
        <Tag tone={item.answer ? "ok" : "danger"}>
          {item.answer ? "ตอบแล้ว" : "รอคำตอบ"}
        </Tag>
        <span className="text-sm leading-[22px]">ถามเมื่อ {item.asked}</span>
      </div>
      <p className="mt-1 font-hand text-[17px] leading-7 wrap-anywhere whitespace-pre-line">
        {item.question}
      </p>
      {editing ? (
        <form onSubmit={submit} className="mt-3 flex flex-col gap-1">
          <label htmlFor={fieldId} className="leading-6 font-bold">
            คำตอบ
          </label>
          <textarea
            id={fieldId}
            value={draft}
            maxLength={MAX_ANSWER}
            rows={3}
            readOnly={sending}
            aria-invalid={Boolean(problem)}
            aria-describedby={`${fieldId}-problem`}
            className="field-sizing-content min-h-[104px] w-full resize-none surface-outline bg-surface px-3.5 py-3 outline-none"
            onChange={(event) => {
              setProblem(undefined);
              setDraft(event.target.value);
            }}
          />
          <div id={`${fieldId}-problem`} role="alert" className="empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
          <button
            type="submit"
            disabled={sending}
            className={`${plainButton} mt-2 self-start`}
          >
            {sending ? "กำลังส่ง…" : "ส่งคำตอบ"}
          </button>
        </form>
      ) : (
        <div className="mt-3 border-t border-line pt-3">
          <p className="font-bold">
            {item.answered ? `ตอบเมื่อ ${item.answered}` : "คำตอบ"}
          </p>
          <p className="wrap-anywhere whitespace-pre-line">
            {item.answer ?? draft}
          </p>
          <button
            type="button"
            className="min-h-11 underline underline-offset-4"
            onClick={() => {
              setDraft(item.answer ?? draft);
              setEditing(true);
            }}
          >
            แก้คำตอบ
          </button>
        </div>
      )}
    </li>
  );
}

/** Oldest first, under a heading for each week from Monday to Sunday. */
export function QuestionList({ items }: { items: DataQuestion[] }) {
  const weeks = Map.groupBy(items, ({ week }) => week);
  const waiting = items.filter(({ answer }) => !answer);

  return (
    <>
      <p className="text-sm leading-[22px] text-ink-muted">
        ทั้งหมด {items.length} ข้อ รอคำตอบ {waiting.length} ข้อ
      </p>
      {waiting[0] && (
        <a
          href={`#${waiting[0].id}`}
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          ไปข้อที่รอคำตอบนานที่สุด
        </a>
      )}
      {[...weeks].map(([week, questions]) => {
        const left = questions.filter(({ answer }) => !answer).length;
        return (
          <section key={week} aria-label={`สัปดาห์ ${week}`} className="mt-7">
            <h2 className="text-[21px] leading-8 font-bold">
              สัปดาห์ {week}
              <span className="ml-3 text-base font-normal">
                {left ? `รอคำตอบ ${left} ข้อ` : "ตอบครบแล้ว"}
              </span>
            </h2>
            <ul className="mt-3 flex max-w-3xl flex-col gap-5">
              {questions.map((item) => (
                <Question key={item.id} item={item} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
