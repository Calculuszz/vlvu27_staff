"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { ErrorText, plainButton, Tag } from "@/components/ui";
import type { DataQuestion } from "@/lib/data-questions/data";
import { MAX_ANSWER } from "@/lib/data-questions/schema";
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
      tabIndex={-1}
      className={`px-7 py-6 -outline-offset-4 outline-navy focus-visible:outline-2 ${item.answer ? "surface-paper-mist" : "surface-paper"}`}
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

/**
 * One tab for each week from Monday to Sunday, the oldest on the left. In
 * each, those without an answer come first, then the oldest.
 */
export function QuestionList({ items }: { items: DataQuestion[] }) {
  const weeks = [...Map.groupBy(items, ({ week }) => week)];
  const waiting = items.filter(({ answer }) => !answer);
  const latest = weeks.at(-1)?.[0];
  const [chosen, setChosen] = useState(latest);
  // A week can go away when its questions are deleted.
  const current = weeks.some(([week]) => week === chosen) ? chosen : latest;
  const row = useRef<HTMLDivElement>(null);
  const baseId = useId();

  // Brings the tab into view without moving the page.
  useEffect(() => {
    const tab = row.current?.querySelector<HTMLElement>("[aria-selected=true]");
    if (!row.current || !tab) return;
    row.current.scrollLeft =
      tab.offsetLeft - (row.current.clientWidth - tab.offsetWidth) / 2;
  }, [current]);

  function move(event: React.KeyboardEvent) {
    const at = weeks.findIndex(([week]) => week === current);
    const to = {
      ArrowLeft: (at - 1 + weeks.length) % weeks.length,
      ArrowRight: (at + 1) % weeks.length,
      Home: 0,
      End: weeks.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    setChosen(weeks[to]?.[0]);
    row.current?.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  }

  function openOldest() {
    const oldest = waiting[0];
    if (!oldest) return;
    // The question can only take the focus once its week shows.
    flushSync(() => setChosen(oldest.week));
    document.getElementById(oldest.id)?.focus();
  }

  return (
    <>
      <p className="text-sm leading-[22px] text-ink-muted">
        ทั้งหมด {items.length} ข้อ รอคำตอบ {waiting.length} ข้อ
      </p>
      {waiting.length > 0 && (
        <button
          type="button"
          className="min-h-11 underline underline-offset-4"
          onClick={openOldest}
        >
          ไปข้อที่รอคำตอบนานที่สุด
        </button>
      )}
      <div
        ref={row}
        role="tablist"
        aria-label="สัปดาห์"
        className="relative -mx-1 mt-4 flex gap-1 overflow-x-auto px-1 pt-1 pb-3"
        onKeyDown={move}
      >
        {weeks.map(([week, questions], index) => {
          const left = questions.filter(({ answer }) => !answer).length;
          return (
            <button
              key={week}
              type="button"
              role="tab"
              id={`${baseId}-tab-${index}`}
              aria-controls={`${baseId}-week-${index}`}
              aria-selected={week === current}
              tabIndex={week === current ? 0 : -1}
              className={`shrink-0 px-5 py-3 text-left leading-6 font-bold whitespace-nowrap -outline-offset-4 outline-navy focus-visible:outline-2 ${
                week === current ? "surface-label-sun" : "surface-label-plain"
              }`}
              onClick={() => setChosen(week)}
            >
              {week}
              <span
                className={`block text-sm leading-[22px] ${left ? "text-danger" : "font-normal"}`}
              >
                {left ? `รอคำตอบ ${left} ข้อ` : "ตอบครบแล้ว"}
              </span>
            </button>
          );
        })}
      </div>
      {/* Every week stays on the page, so a half-written answer is not lost. */}
      {weeks.map(([week, questions], index) => (
        <div
          key={week}
          role="tabpanel"
          id={`${baseId}-week-${index}`}
          aria-labelledby={`${baseId}-tab-${index}`}
          hidden={week !== current}
        >
          <ul className="mt-3 flex max-w-3xl flex-col gap-5">
            {[
              ...questions.filter(({ answer }) => !answer),
              ...questions.filter(({ answer }) => answer),
            ].map((item) => (
              <Question key={item.id} item={item} />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
