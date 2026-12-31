"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { ErrorText, quietButton } from "@/components/ui";
import { MAX_HINT, type MyHint, questions } from "@/lib/hints/schema";
import { signedOut } from "@/lib/staff/messages";
import { saveHints } from "./actions";

/** The four hints of the visitor, saved together. */
export function HintsForm({
  hints,
  next,
}: {
  hints: MyHint[];
  /** Where to go after saving. Without it the visitor stays here. */
  next?: string;
}) {
  const id = useId();
  const router = useRouter();
  const [bodies, setBodies] = useState(hints.map(({ body }) => body ?? ""));
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const [saving, startSaving] = useTransition();

  function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(undefined);
    setDone(false);
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await saveHints(
          // A hint that was sent since stays as it was sent.
          bodies.map((body, index) =>
            hints[index].sent ? (hints[index].body ?? "") : body,
          ),
        );
      } catch {
        refused = "เน็ตหลุดระหว่างบันทึก ที่เขียนไว้ยังอยู่ครบ กดอีกครั้งได้เลย";
      }
      startSaving(() => {
        if (!refused && next) return router.push(next as "/");
        setProblem(refused);
        setDone(!refused);
        // Shows which ones are sent by now.
        router.refresh();
      });
    });
  }

  return (
    <>
      <form onSubmit={save} className="flex flex-1 flex-col">
        <h1 className="-mt-3 text-[28px] leading-[42px] font-bold">
          ใบ้ตัวเอง {questions.length} ข้อ
        </h1>
        <p>คู่ได้อ่านทีละข้อ ทุกวันจันทร์</p>
        <p>ข้อที่ยังไม่ถึงสัปดาห์ กลับมาแก้ได้</p>
        <ol className="-mx-2.5 mt-3 flex flex-col gap-2">
          {questions.map(({ question, example }, index) => {
            const { sent, body } = hints[index];
            const box = `${id}-${index}`;
            const heading = (
              <>
                <span className="block text-[15px] leading-6">
                  สัปดาห์ที่ {index + 1}
                  {sent && " · ส่งถึงคู่แล้ว"}
                </span>
                <span className="block text-lg leading-7 font-bold">
                  {question}
                </span>
              </>
            );
            return (
              <li key={question} className="px-6 pt-5 pb-6 surface-paper">
                {sent ? (
                  <>
                    {heading}
                    <p className="mt-1 text-[17px] leading-[34px] wrap-anywhere whitespace-pre-line">
                      {body}
                    </p>
                  </>
                ) : (
                  <>
                    <label htmlFor={box} className="block">
                      {heading}
                    </label>
                    <textarea
                      id={box}
                      rows={2}
                      maxLength={MAX_HINT}
                      autoComplete="off"
                      placeholder={example}
                      readOnly={saving}
                      value={bodies[index]}
                      onChange={({ target: { value } }) => {
                        setBodies((before) => before.with(index, value));
                        setDone(false);
                      }}
                      className="mt-1 block field-sizing-content min-h-[68px] w-full resize-none text-[17px] ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
                    />
                  </>
                )}
              </li>
            );
          })}
        </ol>
        <p className="mt-4">อย่าใส่ชื่อจริงหรือ IG คู่จะรู้ก่อนวันเฉลย</p>
        <div className="mt-auto flex flex-col items-center pt-6 pb-3">
          <p role="status" className="mb-2 font-bold empty:hidden">
            {done && "บันทึกแล้ว"}
          </p>
          <div role="alert" className="mb-3 empty:hidden">
            {problem && problem !== signedOut && (
              <ErrorText>{problem}</ErrorText>
            )}
          </div>
          <SendButton sending={saving} done={done} sendingText="กำลังบันทึก…">
            บันทึกคำใบ้
          </SendButton>
          {next && (
            <Link href={next as "/"} className={`${quietButton} mt-2`}>
              ไว้เขียนทีหลัง
            </Link>
          )}
        </div>
      </form>
      {/* Not in the form, because it has a form of its own. */}
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </>
  );
}
