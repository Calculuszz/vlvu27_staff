"use client";

import { useRef, useState, useTransition } from "react";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { ErrorText } from "@/components/ui";
import { MAX_QUESTION } from "@/lib/data-questions/schema";
import { signedOut } from "@/lib/staff/messages";
import { PrivacyNotice } from "../privacy";
import { askDataQuestion } from "./actions";

export function QuestionForm() {
  const [question, setQuestion] = useState("");
  const [problem, setProblem] = useState<string>();
  const [sent, setSent] = useState(false);
  const [sending, startSending] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  /** Kept between tries, so a question that did arrive is not stored twice. */
  const id = useRef<string>(undefined);

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(false);
    if (!question.trim()) {
      setProblem("พิมพ์คำถามก่อนส่ง");
      field.current?.focus();
      return;
    }

    id.current ??= crypto.randomUUID();
    const input = { id: id.current, question };
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await askDataQuestion(input);
      } catch {
        refused = "เน็ตหลุดระหว่างส่ง คำถามยังอยู่ครบ กดส่งอีกครั้งได้เลย";
      }
      startSending(() => {
        setProblem(refused);
        if (refused) return;
        id.current = undefined;
        setQuestion("");
        setSent(true);
      });
    });
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col">
      <div className="-mx-2.5 px-[22px] pt-[59px] pb-6 surface-page">
        <label htmlFor="question" className="font-bold">
          อยากถามอะไรเรื่องข้อมูลของคุณ
        </label>
        <p id="question-hint" className="text-sm leading-[22px]">
          ไม่ต้องบอกว่าคุณตอบ Mood Check หรือเขียนความเห็นนิรนามว่าอะไร
        </p>
        <textarea
          ref={field}
          id="question"
          value={question}
          maxLength={MAX_QUESTION}
          rows={4}
          autoComplete="off"
          readOnly={sending}
          placeholder="เช่น ข้อมูลของฉันจะถูกลบเมื่อไร"
          aria-invalid={Boolean(problem) && !question.trim()}
          aria-describedby="question-hint question-problem"
          className="mt-1 block field-sizing-content min-h-[136px] w-full resize-none font-hand text-lg ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
          onChange={(event) => {
            id.current = undefined;
            setProblem(undefined);
            setSent(false);
            setQuestion(event.target.value);
          }}
        />
      </div>
      <PrivacyNotice form="question" className="-mx-2.5 mt-5 px-6" />
      <div id="question-problem" role="alert" className="mt-4 empty:hidden">
        {problem && problem !== signedOut && <ErrorText>{problem}</ErrorText>}
      </div>
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
      <SendButton sending={sending} className="mt-4">
        ส่งคำถาม
      </SendButton>
      <div role="status" className="mt-3 font-bold empty:hidden">
        {sent && "ส่งถึงแอดมินแล้ว กลับมาดูคำตอบที่หน้านี้"}
      </div>
    </form>
  );
}
