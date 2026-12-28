"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { preload } from "react-dom";
import type { OpenRequest } from "@/lib/support/data";
import {
  channels,
  MAX_CONTACT,
  MAX_DETAILS,
  type SupportDraft,
  supportInput,
  topics,
} from "@/lib/support/schema";
import { ErrorText, Field, mainButton } from "../admin/surveys/ui";
import { Chip, quietButton } from "../ui";
import { requestSupport } from "./actions";
import { Hotline } from "./ui";

const contactLabel = {
  any: "LINE ID หรือชื่อ IG",
  line: "LINE ID",
  instagram: "ชื่อ IG",
};

const offline = "อินเทอร์เน็ตหลุดระหว่างส่ง ข้อความที่พิมพ์ไว้ยังอยู่ครบ ลองส่งอีกครั้งได้เลย";

function BeforeSending() {
  return (
    <section className="-mr-2 -ml-9 py-[26px] pr-5 pl-9 surface-paper-mist">
      <h2 className="flex items-center gap-2 font-bold">
        <Image src="/icons/shield-check.svg" alt="" width={22} height={22} />
        ก่อนส่ง
      </h2>
      <ul className="list-disc pl-5 leading-[26px]">
        <li>HR 2 คนที่รับเรื่องเท่านั้นที่เห็นคำขอนี้</li>
        <li>ใช้เพื่อติดต่อกลับ และลบ 30 วันหลังปิดเรื่อง</li>
        <li>ไม่ใช่ช่องทางฉุกเฉิน ถ้าเร่งด่วนโทร 1323</li>
      </ul>
    </section>
  );
}

function Choices<Id extends string>({
  name,
  legend,
  options,
  value,
  error,
  onChange,
}: {
  name: string;
  legend: string;
  options: readonly { id: Id; label: string }[];
  value: Id | undefined;
  error?: string;
  onChange: (id: Id) => void;
}) {
  return (
    <fieldset aria-describedby={error && `${name}-error`}>
      <legend className="mb-1 leading-6 font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map(({ id, label }) => (
          <Chip
            key={id}
            type="radio"
            name={name}
            checked={value === id}
            onChange={() => onChange(id)}
          >
            {label}
          </Chip>
        ))}
      </div>
      {error && (
        <div className="mt-1 flex">
          <ErrorText id={`${name}-error`}>{error}</ErrorText>
        </div>
      )}
    </fieldset>
  );
}

function Failed({
  problem,
  sending,
  onAgain,
  onBack,
}: {
  problem: string;
  sending: boolean;
  onAgain: () => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="flex flex-1 flex-col">
      <div className="relative -mx-6 flex h-[270px] items-center justify-end pr-8">
        <div className="absolute inset-y-4 -right-10 left-[88px] rotate-5 surface-paper-blush" />
        <Image
          src="/paper-plane.png"
          alt=""
          width={230}
          height={186}
          // Keeps the address that was fetched ahead.
          unoptimized
          className="relative h-auto rotate-24 drop-shadow-[0_2px_2px_#3a223047]"
        />
      </div>
      <h1
        ref={heading}
        tabIndex={-1}
        className="mt-6 text-[34px] leading-[48px] font-bold outline-none"
      >
        ยังส่งไม่สำเร็จ
      </h1>
      <p>{problem}</p>
      <Hotline className="my-6! self-start" />
      <div className="mt-auto flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={sending}
          className={`${mainButton} w-full`}
          onClick={onAgain}
        >
          {sending ? "กำลังส่ง…" : "ส่งอีกครั้ง"}
        </button>
        <button
          type="button"
          disabled={sending}
          className={quietButton}
          onClick={onBack}
        >
          กลับไปแก้ข้อความ
        </button>
      </div>
    </div>
  );
}

export function SupportForm({
  request,
  onSent,
  onBack,
}: {
  /** The open request to change, if there is one. */
  request: OpenRequest | null;
  onSent: () => void;
  onBack?: () => void;
}) {
  const [draft, setDraft] = useState<SupportDraft>(request ?? {});
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sending, startSending] = useTransition();
  const summary = useRef<HTMLDivElement>(null);

  // Shown when the connection drops, which is too late to fetch them.
  preload("/paper-plane.png", { as: "image" });
  preload("/textures/slip-danger.png", { as: "image" });
  preload("/textures/crayon-underline.png", { as: "image" });

  const parsed = supportInput.safeParse({ contact: "", details: "", ...draft });
  const errors: Partial<Record<PropertyKey, string>> = {};
  if (checked && !parsed.success) {
    for (const { path, message } of parsed.error.issues) {
      errors[path[0]!] ??= message;
    }
  }
  const missing = Object.keys(errors).length;

  function change(next: SupportDraft) {
    setDraft((current) => ({ ...current, ...next }));
  }

  function submit() {
    setChecked(true);
    if (!parsed.success) {
      // It may have only just appeared.
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    startSending(async () => {
      let refused: string | undefined;
      try {
        refused = await requestSupport(parsed.data);
      } catch {
        refused = offline;
      }
      // Together with the new data from the server.
      startSending(() => (refused ? setProblem(refused) : onSent()));
    });
  }

  if (problem) {
    return (
      <Failed
        problem={problem}
        sending={sending}
        onAgain={submit}
        onBack={() => setProblem(undefined)}
      />
    );
  }

  const left = MAX_DETAILS - (draft.details ?? "").length;
  return (
    <form
      noValidate
      className="flex flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-start justify-between">
        <h1 className="text-[34px] leading-[48px] font-bold whitespace-nowrap max-[360px]:text-[28px]">
          {request ? (
            <>
              แก้ช่องทาง
              <br />
              ติดต่อ
            </>
          ) : (
            <>
              อยากให้
              <br />
              ใครสักคนฟัง
            </>
          )}
        </h1>
        <Hotline className="-mr-[42px]!" />
      </div>
      <div className="mt-4">
        {missing > 0 ? (
          <div
            ref={summary}
            tabIndex={-1}
            role="alert"
            className="flex gap-3 surface-outline bg-danger-soft px-3 py-2 outline-none [border-image-source:url(/textures/outline-error.png)]!"
          >
            <Image
              src="/icons/warning.svg"
              alt=""
              width={22}
              height={22}
              className="mt-0.5 self-start"
            />
            <div className="text-[15px] leading-[25px]">
              <p className="text-base font-bold text-danger">
                ยังส่งไม่ได้ ขาดอีก {missing} ช่อง
              </p>
              <p>ช่องที่กรอกแล้วยังอยู่ครบ</p>
            </div>
          </div>
        ) : (
          <BeforeSending />
        )}
      </div>

      <fieldset
        disabled={sending}
        className="-mx-1 mt-9 mb-6 flex min-w-0 flex-col gap-5"
      >
        <Choices
          name="topic"
          legend="อยากคุยเรื่องอะไร"
          options={topics}
          value={draft.topic}
          error={errors.topic}
          onChange={(topic) => change({ topic })}
        />
        <Choices
          name="channel"
          legend="สะดวกให้ติดต่อทางไหน"
          options={channels}
          value={draft.channel}
          error={errors.channel}
          onChange={(channel) => change({ channel })}
        />
        <Field
          label={contactLabel[draft.channel ?? "any"]}
          value={draft.contact ?? ""}
          error={errors.contact}
          maxLength={MAX_CONTACT}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => change({ contact: event.target.value })}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="details" className="leading-6 font-bold">
            รายละเอียดเพิ่มเติม (ไม่บังคับ)
          </label>
          <textarea
            id="details"
            value={draft.details ?? ""}
            maxLength={MAX_DETAILS}
            rows={3}
            autoComplete="off"
            placeholder="เช่น ช่วงเวลาที่สะดวก"
            aria-describedby={left <= 100 ? "details-left" : undefined}
            className="block field-sizing-content min-h-[124px] w-full resize-none surface-outline bg-surface px-3.5 py-[11px] outline-none placeholder:text-ink-muted"
            onChange={(event) => change({ details: event.target.value })}
          />
          {left <= 100 && (
            <p id="details-left" className="text-sm leading-[22px]">
              พิมพ์ได้อีก {left} ตัวอักษร
            </p>
          )}
        </div>
      </fieldset>

      <div className="mt-auto flex flex-col items-center gap-1">
        <button
          type="submit"
          disabled={sending}
          className={`${mainButton} w-full`}
        >
          {sending ? "กำลังส่ง…" : request ? "บันทึก" : "ส่งให้ HR"}
        </button>
        {onBack && (
          <button
            type="button"
            disabled={sending}
            className={quietButton}
            onClick={onBack}
          >
            ไม่แก้แล้ว
          </button>
        )}
      </div>
    </form>
  );
}
