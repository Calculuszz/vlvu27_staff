"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { flushSync, preload } from "react-dom";
import { SendButton } from "@/components/send-button";
import { Chip, Field, mainButton, quietButton } from "@/components/ui";
import {
  categories,
  type Category,
  MAX_MESSAGE,
  MAX_TOPIC,
} from "@/lib/feedback/schema";
import { PrivacyNotice } from "../privacy";
import { submitFeedback } from "./actions";

const mailbox = "h-auto drop-shadow-[0_5px_4px_#3a223059]";

function Sent({ onAgain }: { onAgain: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // This replaces the form, so tell screen readers where they are.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-1 flex-col pt-3">
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-[34px] leading-[48px] font-bold outline-none"
      >
        ถึงกล่องแล้ว
      </h1>
      <p>HR จะอ่านและนำไปพิจารณา เรื่องที่ปรับปรุงแล้วจะขึ้นใน You Said, We Did</p>
      {/* Neither link is fetched ahead: that would send a request with the
          session, right after the anonymous message. */}
      <button
        type="button"
        className={`${mainButton} mt-8 self-start`}
        onClick={onAgain}
      >
        เขียนอีกเรื่อง
      </button>
      <Link
        href="/care"
        prefetch={false}
        className={`${quietButton} mt-1 self-start`}
      >
        กลับไปหน้าแรก
      </Link>
      <Link
        href="/care/support"
        prefetch={false}
        className={`${quietButton} mt-1 self-start`}
      >
        อยากให้ HR ติดต่อกลับ
      </Link>
      <div className="relative -mr-6 -mb-6 flex flex-1 items-end pt-10">
        <div className="absolute -right-16 -bottom-16 left-24 h-72 -rotate-3 surface-paper-mist" />
        <Image
          src="/mailbox.png"
          alt=""
          width={420}
          height={407}
          className={`idle-sway ${mailbox} relative -right-9 mb-20 w-[330px] rotate-4`}
        />
      </div>
    </div>
  );
}

export function FeedbackForm({ pass }: { pass: string }) {
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState<Category>();
  const [topic, setTopic] = useState("");
  const [empty, setEmpty] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sent, setSent] = useState(false);
  const [sending, startSending] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  /** Kept between tries, so a message that did arrive is not stored twice. */
  const id = useRef<string>(undefined);

  // Next.js hides a page on navigation and keeps its state. Coming back starts a
  // new message, while one that was not sent yet is still there.
  useLayoutEffect(() => () => setSent(false), []);

  // Shown when the connection drops, which is too late to fetch them.
  preload("/icons/retry.svg", { as: "image" });
  preload("/textures/outline-error.png", { as: "image" });
  preload("/textures/crayon-underline.png", { as: "image" });

  // Starting over asks the server for nothing, and the next message gets its
  // own ID, so two messages never show that one person wrote both.
  function startOver() {
    id.current = undefined;
    setProblem(undefined);
    setMessage("");
    setCategory(undefined);
    setTopic("");
  }

  if (sent) {
    return (
      <Sent
        onAgain={() => {
          // Now, so the field exists to be focused, and phones open the keyboard.
          flushSync(() => setSent(false));
          field.current?.focus();
        }}
      />
    );
  }

  function change(next: string, nextCategory = category) {
    id.current = undefined;
    setEmpty(false);
    setMessage(next);
    setCategory(nextCategory);
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) {
      setEmpty(true);
      field.current?.focus();
      return;
    }

    id.current ??= crypto.randomUUID();
    const input = {
      pass,
      id: id.current,
      message,
      category,
      topic: category === "other" ? topic : undefined,
    };
    startSending(async () => {
      try {
        const refused = await submitFeedback(input);
        setProblem(refused);
        if (!refused) {
          startOver();
          setSent(true);
        }
      } catch {
        setProblem("เน็ตหลุดระหว่างส่ง ข้อความยังอยู่ครบ กดหย่อนอีกครั้งได้เลย");
      }
    });
  }

  const left = MAX_MESSAGE - message.length;
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <h1 className="sr-only">ความเห็นนิรนาม</h1>
      <div className="-mx-2.5 px-[22px] pt-[59px] pb-6 surface-page">
        <label htmlFor="message" className="font-bold">
          อยากบอกอะไรกับทีม
        </label>
        <textarea
          ref={field}
          id="message"
          value={message}
          maxLength={MAX_MESSAGE}
          rows={6}
          autoComplete="off"
          readOnly={sending}
          placeholder="ความเห็น ปัญหา หรือสิ่งที่อยากให้เปลี่ยน"
          aria-invalid={empty}
          aria-describedby={empty ? "message-error" : "message-left"}
          className="block field-sizing-content min-h-[204px] w-full resize-none font-hand text-lg ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
          onChange={(event) => change(event.target.value)}
        />
        <div role="alert" className="mt-1.5 empty:hidden">
          {empty && (
            <p
              id="message-error"
              className="flex items-start gap-1.5 text-sm leading-[22px] text-danger"
            >
              <Image
                src="/icons/warning.svg"
                alt=""
                width={18}
                height={18}
                className="mt-0.5"
              />
              พิมพ์ข้อความก่อนหย่อนลงกล่อง
            </p>
          )}
        </div>
        {left <= 100 && (
          <p
            id="message-left"
            className="mt-1.5 text-sm leading-[22px] text-ink-muted"
          >
            พิมพ์ได้อีก {left} ตัวอักษร
          </p>
        )}
      </div>

      <fieldset className="-mx-1.5 mt-3.5" disabled={sending}>
        <legend className="sr-only">เป็นเรื่องอะไร (ไม่เลือกก็ได้)</legend>
        <div className="flex flex-wrap gap-1">
          {categories.map(({ id: value, label }) => (
            <Chip
              key={value}
              type="radio"
              name="category"
              checked={category === value}
              onChange={() => change(message, value)}
            >
              {label}
            </Chip>
          ))}
        </div>
        {category === "other" && (
          <div className="mt-2 px-1.5">
            <Field
              label="หัวข้อ (ไม่ใส่ก็ได้)"
              hint="อย่าใส่ชื่อหรือข้อมูลที่บอกได้ว่าเป็นใคร"
              value={topic}
              maxLength={MAX_TOPIC}
              autoComplete="off"
              onChange={(event) => {
                id.current = undefined;
                setTopic(event.target.value);
              }}
            />
          </div>
        )}
      </fieldset>

      <PrivacyNotice form="feedback" className="-mx-2.5 mt-5 px-6" />

      <div className="mt-auto flex items-center justify-between gap-2 py-3">
        <div role="alert" className="contents">
          {problem && (
            <div className="-ml-1.5 surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
              <p className="text-base leading-7 font-bold">ยังไม่ถึงกล่อง</p>
              <p>{problem}</p>
            </div>
          )}
        </div>
        {!problem && (
          <p className="leading-[25px]">
            <b>HR และผู้ดูแลเว็บเห็นข้อความ</b>
            <br />
            แต่ไม่เห็นชื่อ อีเมล หรือเวลาที่ส่ง
          </p>
        )}
        <Image
          src="/mailbox.png"
          alt=""
          width={420}
          height={407}
          loading="eager"
          className={`${mailbox} -mr-3.5 shrink-0 rotate-3 ${problem ? "w-[172px]" : "w-48"}`}
        />
      </div>

      <SendButton sending={sending} sendingText="กำลังหย่อน…">
        {problem && (
          <Image src="/icons/retry.svg" alt="" width={24} height={24} />
        )}
        {problem ? "หย่อนอีกครั้ง" : "หย่อนลงกล่อง"}
      </SendButton>
      {problem && (
        <button
          type="button"
          disabled={sending}
          className={`${quietButton} mt-1 self-center`}
          onClick={() => {
            startOver();
            field.current?.focus();
          }}
        >
          ลบข้อความนี้
        </button>
      )}
    </form>
  );
}
