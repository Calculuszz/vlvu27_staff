"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { preload } from "react-dom";
import { findPeople, similarPeople } from "@/lib/thanks/match";
import { MAX_MESSAGE, type Person } from "@/lib/thanks/schema";
import { ErrorText, Field, mainButton } from "../../admin/surveys/ui";
import { arrow, Choice, quietButton, sticker } from "../../ui";
import { sendThanks } from "../actions";

const MAX_SHOWN = 6;

function Sent({ to, onAgain }: { to: string; onAgain: () => void }) {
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
        ส่งถึง {to} แล้ว
      </h1>
      <p>มีแค่คนรับที่เห็นข้อความนี้ ผู้ดูแลจะเห็นก็ต่อเมื่อคนรับกดรายงาน</p>
      <div className="grid flex-1 place-items-center py-8">
        <Image
          src="/envelope.png"
          alt=""
          width={260}
          height={184}
          className="h-auto rotate-3 drop-shadow-[0_5px_4px_#3a223059]"
        />
      </div>
      <div className="flex flex-col items-center gap-1">
        {/* Not fetched ahead: that would send a request with the session, right
            after a message without a name. */}
        <Link
          href="/care/thanks"
          prefetch={false}
          className={`${mainButton} w-full`}
        >
          กลับไปหน้าขอบคุณกัน
        </Link>
        <button type="button" className={quietButton} onClick={onAgain}>
          เขียนถึงคนอื่นอีก
        </button>
      </div>
    </div>
  );
}

function PersonLines({ person }: { person: Person }) {
  return (
    <span className="min-w-0 flex-1 wrap-anywhere">
      <span className="block leading-6 font-bold">{person.name}</span>
      {person.department && (
        <span className="block leading-6">ฝ่าย {person.department}</span>
      )}
    </span>
  );
}

function PeopleList({
  title,
  people,
  onChoose,
}: {
  title: string;
  people: Person[];
  onChoose: (person: Person) => void;
}) {
  return (
    <section className="mt-3">
      <h2 className="leading-6 font-bold">{title}</h2>
      <ul className="-mx-2.5 mt-1">
        {people.slice(0, MAX_SHOWN).map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="flex min-h-[86px] w-full items-center gap-3 px-[25px] py-4 text-left -outline-offset-4 outline-navy surface-paper focus-visible:outline-2"
              onClick={() => onChoose(entry)}
            >
              <PersonLines person={entry} />
              {arrow}
            </button>
          </li>
        ))}
      </ul>
      {people.length > MAX_SHOWN && (
        <p className="mt-1 text-sm leading-[22px]">
          ยังมีอีก {people.length - MAX_SHOWN} คน พิมพ์ชื่อเพิ่มเพื่อให้เจอเร็วขึ้น
        </p>
      )}
    </section>
  );
}

export function ThanksForm({
  pass,
  myName,
  people,
}: {
  pass: string;
  /** Missing for someone who is not in the Staff list yet. */
  myName?: string;
  people: Person[];
}) {
  const [query, setQuery] = useState("");
  const [to, setTo] = useState<Person>();
  const [message, setMessage] = useState("");
  const [signed, setSigned] = useState(Boolean(myName));
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sent, setSent] = useState(false);
  const [sending, startSending] = useTransition();
  const search = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLTextAreaElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  /** Kept between tries, so a message that did arrive is not stored twice. */
  const id = useRef<string>(undefined);

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/warning.svg", { as: "image" });

  if (sent && to) {
    return (
      <Sent
        to={to.name}
        onAgain={() => {
          id.current = undefined;
          setTo(undefined);
          setQuery("");
          setMessage("");
          setChecked(false);
          setSent(false);
        }}
      />
    );
  }

  const choosing = !to && Boolean(query.trim());
  const found = choosing ? findPeople(people, query) : [];
  const similar =
    choosing && found.length === 0 ? similarPeople(people, query) : [];
  const empty = !message.trim();

  function choose(person: Person | undefined) {
    id.current = undefined;
    setProblem(undefined);
    setTo(person);
    // The button that was pressed is gone, so move on from there.
    requestAnimationFrame(() =>
      person
        ? change.current?.focus()
        : search.current?.querySelector("input")?.focus(),
    );
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (!to) {
      search.current?.querySelector("input")?.focus();
      return;
    }
    if (empty) {
      letter.current?.focus();
      return;
    }

    id.current ??= crypto.randomUUID();
    const input = { pass, id: id.current, to: to.id, message, signed };
    startSending(async () => {
      try {
        const refused = await sendThanks(input);
        setProblem(refused);
        if (!refused) setSent(true);
      } catch {
        setProblem("เน็ตหลุดระหว่างส่ง ข้อความยังอยู่ครบ กดส่งอีกครั้งได้เลย");
      }
    });
  }

  const left = MAX_MESSAGE - message.length;
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <h1 className="sr-only">เขียนขอบคุณ</h1>
      {to ? (
        <div>
          <p className="leading-6 font-bold">ถึงใคร</p>
          <div className="-mx-2.5 mt-1 flex items-center gap-3 px-[25px] py-4 surface-paper">
            <PersonLines person={to} />
            <button
              ref={change}
              type="button"
              disabled={sending}
              className={quietButton}
              onClick={() => choose(undefined)}
            >
              เปลี่ยนคน
            </button>
          </div>
        </div>
      ) : (
        <div ref={search}>
          <Field
            label="ถึงใคร"
            placeholder="พิมพ์ชื่อเล่นหรือฝ่าย"
            value={query}
            autoComplete="off"
            error={
              choosing && found.length === 0
                ? "ไม่มีชื่อนี้ในรายชื่อ Staff"
                : checked && !choosing
                  ? "พิมพ์ชื่อ แล้วเลือกคนรับก่อนส่ง"
                  : undefined
            }
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !choosing) return;
              event.preventDefault();
              if (found.length === 1) choose(found[0]);
            }}
          />
          <p role="status" className="sr-only">
            {choosing && `พบ ${found.length} คน`}
          </p>
        </div>
      )}

      {choosing ? (
        <>
          {found.length > 0 && (
            <PeopleList title="เลือกคนรับ" people={found} onChoose={choose} />
          )}
          {similar.length > 0 && (
            <PeopleList
              title="หมายถึงคนนี้หรือเปล่า"
              people={similar}
              onChoose={choose}
            />
          )}
          <div className="grid flex-1 place-items-center py-8">
            <Image
              src="/envelope-open.png"
              alt=""
              width={196}
              height={204}
              className="h-auto rotate-4 drop-shadow-[0_5px_4px_#3a223059]"
            />
          </div>
          <div className="text-center">
            <button
              type="button"
              disabled
              className="min-h-[58px] w-full surface-outline bg-surface px-6 font-bold text-ink-muted"
            >
              ส่งคำขอบคุณ
            </button>
            <p className="mt-1 text-sm leading-[22px]">
              เลือกคนรับก่อนถึงจะเขียนต่อได้
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="relative mt-10 -mr-2 -ml-9 py-7 pr-8 pl-[43px] surface-paper-blush">
            <Image
              src="/textures/washi-dot.png"
              alt=""
              width={92}
              height={28}
              className="absolute -top-3.5 left-1/2 -translate-x-1/2 -rotate-3 opacity-94 drop-shadow-[0_2px_2px_#3a223047]"
            />
            <label htmlFor="message" className="sr-only">
              ข้อความ
            </label>
            <textarea
              ref={letter}
              id="message"
              value={message}
              maxLength={MAX_MESSAGE}
              rows={6}
              autoComplete="off"
              readOnly={sending}
              placeholder="ขอบคุณที่..."
              aria-invalid={checked && empty}
              aria-describedby={
                checked && empty ? "message-error" : "message-left"
              }
              className="block field-sizing-content min-h-[204px] w-full resize-none font-hand text-lg ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
              onChange={(event) => {
                id.current = undefined;
                setMessage(event.target.value);
              }}
            />
            <Image
              src="/heart-small.png"
              alt=""
              width={74}
              height={69}
              className={`${sticker} pointer-events-none absolute -right-3 -bottom-7 rotate-12`}
            />
          </div>
          <div role="alert" className="mt-1.5 flex pr-16 empty:hidden">
            {checked && empty && (
              <ErrorText id="message-error">พิมพ์ข้อความก่อนส่ง</ErrorText>
            )}
          </div>
          {left <= 100 && (
            <p
              id="message-left"
              className="mt-1.5 pr-16 text-sm leading-[22px] text-ink-muted"
            >
              พิมพ์ได้อีก {left} ตัวอักษร
            </p>
          )}

          <fieldset disabled={sending} className="-mx-1 mt-10 min-w-0">
            <legend className="mb-1 leading-6 font-bold">ลงชื่อไหม</legend>
            <div className="flex flex-col gap-1">
              {myName && (
                <Choice
                  name="signed"
                  checked={signed}
                  onChange={() => {
                    id.current = undefined;
                    setSigned(true);
                  }}
                >
                  ลงชื่อ {myName}
                </Choice>
              )}
              <Choice
                name="signed"
                checked={!signed}
                onChange={() => {
                  id.current = undefined;
                  setSigned(false);
                }}
              >
                ไม่ระบุชื่อ
              </Choice>
            </div>
            <p className="mt-1.5 text-sm leading-[22px]">
              {!myName && "ยังไม่มีชื่อเล่นของคุณในรายชื่อ Staff เลยลงชื่อไม่ได้ "}
              {!signed && "ระบบไม่เก็บว่าใครส่ง แม้แต่ผู้ดูแลก็ไม่เห็น"}
            </p>
          </fieldset>

          <div className="mt-auto pt-6">
            <div role="alert" className="mb-3 empty:hidden">
              {problem && (
                <div className="surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
                  <p className="text-base leading-7 font-bold">ยังส่งไม่สำเร็จ</p>
                  <p>{problem}</p>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={sending}
              className={`${mainButton} w-full`}
            >
              {sending ? "กำลังส่ง…" : problem ? "ส่งอีกครั้ง" : "ส่งคำขอบคุณ"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
