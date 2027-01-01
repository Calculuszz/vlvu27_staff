"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { preload } from "react-dom";
import { Developing } from "@/components/developing";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import {
  Choice,
  ErrorText,
  Field,
  focusRing,
  mainButton,
  plainButton,
  quietButton,
  sticker,
} from "@/components/ui";
import { signedOut } from "@/lib/staff/messages";
import { keepThanks } from "@/lib/thanks/kept";
import { redrawPicture } from "@/lib/thanks/picture";
import {
  chosenFrom,
  describeReceivers,
  nameSome,
  noChoice,
  unclearNames,
} from "@/lib/thanks/receivers";
import {
  MAX_MESSAGE,
  MAX_WITH_PICTURE,
  type Person,
} from "@/lib/thanks/schema";
import { songLink } from "@/lib/thanks/song";
import { sendThanks } from "../actions";
import { Receivers } from "./receivers";

/** Writes the day as "2027-01-11". */
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format();

function Sent({
  to,
  people,
  missed,
  takeback,
  onAgain,
}: {
  to: Person[];
  people: Person[];
  /** Chosen, but no longer in the Staff list. */
  missed: Person[];
  /** Where the message can be taken back from. */
  takeback: "anywhere" | "here" | "nowhere";
  onAgain: () => void;
}) {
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
        ส่งถึง {describeReceivers(to, people)} แล้ว
      </h1>
      <p>มีแค่คนรับที่เห็นข้อความนี้ ผู้ดูแลจะเห็นก็ต่อเมื่อคนรับกดรายงาน</p>
      {missed.length > 0 && (
        <p className="mt-2 font-bold">
          ไม่ได้ส่งถึง {nameSome(missed.map(({ name }) => name))} เพราะไม่อยู่ในรายชื่อ
          Staff แล้ว
        </p>
      )}
      {to.length > 1 && (
        <p className="mt-2">แต่ละคนได้รับแยกกัน และไม่เห็นว่าคุณส่งถึงใครอีก</p>
      )}
      <p className="mt-2">
        {
          {
            anywhere: "เปลี่ยนใจเมื่อไร ดึงกลับได้ที่หน้าข้อความที่คุณส่ง",
            here: "เปลี่ยนใจเมื่อไร ดึงกลับได้ที่หน้าข้อความที่คุณส่ง จากเบราว์เซอร์นี้เท่านั้น",
            nowhere: "เบราว์เซอร์นี้ไม่ให้จำข้อความไว้ เลยดึงกลับไม่ได้",
          }[takeback]
        }
      </p>
      <div className="grid flex-1 place-items-center py-8">
        <Image
          src="/envelope.png"
          alt=""
          width={260}
          height={184}
          className="h-auto idle-float rotate-3 drop-shadow-[0_5px_4px_#3a223059]"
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
        {takeback !== "nowhere" && (
          <Link
            href="/care/thanks/sent"
            prefetch={false}
            className={quietButton}
          >
            ข้อความที่คุณส่ง
          </Link>
        )}
      </div>
    </div>
  );
}

/** Choosing a picture, or looking at the chosen one. */
function PicturePicker({
  picture,
  disabled,
  onChange,
}: {
  picture?: string;
  disabled: boolean;
  onChange: (picture: string | undefined) => void;
}) {
  const [problem, setProblem] = useState<string>();
  const [busy, startReading] = useTransition();

  function read(file: File) {
    setProblem(undefined);
    startReading(async () => {
      try {
        const redrawn = await redrawPicture(file);
        startReading(() => onChange(redrawn));
      } catch {
        setProblem("เปิดรูปนี้ไม่ได้ ลองรูปอื่นที่เป็น JPG, PNG หรือ WebP");
      }
    });
  }

  return (
    <div>
      {picture && (
        <Developing
          key={picture}
          on
          className="mb-2 block w-fit rounded-control"
        >
          <Image
            src={`data:image/jpeg;base64,${picture}`}
            alt="รูปที่เลือก"
            width={320}
            height={240}
            unoptimized
            className="h-auto max-h-[300px] w-auto max-w-full"
          />
        </Developing>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label
          className={`relative ${plainButton} ${focusRing} ${disabled || busy ? "opacity-60" : "cursor-pointer"}`}
        >
          {busy ? "กำลังเตรียมรูป…" : picture ? "เปลี่ยนรูป" : "แนบรูป"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled || busy}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) read(file);
            }}
          />
        </label>
        {picture && (
          <button
            type="button"
            disabled={disabled || busy}
            className={quietButton}
            onClick={() => onChange(undefined)}
          >
            เอารูปออก
          </button>
        )}
      </div>
      <div role="alert" className="mt-1.5 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
    </div>
  );
}

export function ThanksForm({
  account,
  pass,
  myName,
  people,
  departments,
}: {
  account: string;
  pass: string;
  /** Missing for someone who is not in the Staff list yet. */
  myName?: string;
  people: Person[];
  departments: string[];
}) {
  const [choice, setChoice] = useState(noChoice);
  const [got, setGot] = useState<Person[]>([]);
  const [missed, setMissed] = useState<Person[]>([]);
  const [message, setMessage] = useState("");
  const [picture, setPicture] = useState<string>();
  const [songText, setSongText] = useState("");
  const [songLeft, setSongLeft] = useState(false);
  const [signed, setSigned] = useState(Boolean(myName));
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [sent, setSent] =
    useState<React.ComponentProps<typeof Sent>["takeback"]>();
  const [sending, startSending] = useTransition();
  const receivers = useRef<HTMLDivElement>(null);
  const letter = useRef<HTMLTextAreaElement>(null);
  const songBox = useRef<HTMLDivElement>(null);
  /** Kept between tries, so a message that did arrive is not stored twice. */
  const ids = useRef({ key: "", copies: new Map<string, string>() });

  function forgetIds() {
    ids.current = { key: "", copies: new Map() };
  }

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/warning.svg", { as: "image" });

  if (sent) {
    return (
      <Sent
        to={got}
        people={people}
        missed={missed}
        takeback={sent}
        onAgain={() => {
          forgetIds();
          setChoice(noChoice);
          setMessage("");
          setPicture(undefined);
          setSongText("");
          setSongLeft(false);
          setChecked(false);
          setSent(undefined);
        }}
      />
    );
  }

  const to = chosenFrom(choice, people);
  const tooManyForPicture = Boolean(picture) && to.length > MAX_WITH_PICTURE;
  const song = songLink(songText);
  const badSong = Boolean(songText.trim()) && !song;
  const empty = !message.trim() && !picture && !songText.trim();

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    const [unclear] = unclearNames(choice, people);
    if (unclear) {
      setChoice({ ...choice, tried: unclearNames(choice, people) });
      document
        .getElementById(`names-${unclear}`)
        ?.querySelector<HTMLInputElement>("input:not([type])")
        ?.focus();
      return;
    }
    if (to.length === 0) {
      receivers.current?.querySelector("button")?.focus();
      return;
    }
    if (empty) {
      letter.current?.focus();
      return;
    }

    if (badSong) {
      songBox.current?.querySelector("input")?.focus();
      return;
    }

    if (tooManyForPicture) {
      receivers.current?.querySelector("button")?.focus();
      return;
    }

    const { copies } = ids.current;
    ids.current.key ||= crypto.randomUUID();
    for (const { id } of to)
      if (!copies.has(id)) copies.set(id, crypto.randomUUID());
    const input = {
      pass,
      key: ids.current.key,
      copies: to.map(({ id }) => ({ id: copies.get(id)!, to: id })),
      message,
      song,
      picture,
      signed,
    };
    startSending(async () => {
      try {
        const result = await sendThanks(input);
        if ("problem" in result) return setProblem(result.problem);
        setProblem(undefined);
        const got = to.filter(({ id }) => result.reached.includes(id));
        setMissed(to.filter((person) => !got.includes(person)));
        setGot(got);
        if (signed) return setSent("anywhere");
        const letterText = message.trim();
        const kept = keepThanks(account, {
          id: input.copies[0]!.id,
          key: input.key,
          to: describeReceivers(got, people),
          message:
            letterText.length > 60 ? `${letterText.slice(0, 60)}…` : letterText,
          song: Boolean(song),
          picture: Boolean(picture),
          sent_on: today(),
        });
        setSent(kept ? "here" : "nowhere");
      } catch {
        setProblem("เน็ตหลุดระหว่างส่ง ข้อความยังอยู่ครบ กดส่งอีกครั้งได้เลย");
      }
    });
  }

  const left = MAX_MESSAGE - message.length;
  return (
    <form noValidate onSubmit={submit} className="flex flex-1 flex-col">
      <h1 className="sr-only">เขียนขอบคุณ</h1>
      <div ref={receivers}>
        <Receivers
          people={people}
          departments={departments}
          choice={choice}
          disabled={sending}
          error={
            tooManyForPicture
              ? `มีรูปส่งได้ไม่เกิน ${MAX_WITH_PICTURE} คน เอารูปออก หรือเลือกคนน้อยลง`
              : checked && to.length === 0
                ? "เลือกคนรับอย่างน้อย 1 คนก่อนส่ง"
                : undefined
          }
          onChange={(next) => {
            setProblem(undefined);
            setChoice(next);
          }}
        />
      </div>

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
          aria-describedby={checked && empty ? "message-error" : "message-left"}
          className="block field-sizing-content min-h-[204px] w-full resize-none font-hand text-lg ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
          onChange={(event) => {
            forgetIds();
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
          <ErrorText id="message-error">
            พิมพ์ข้อความ หรือแนบรูปหรือเพลงก่อนส่ง
          </ErrorText>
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

      <div className="mt-10 flex flex-col gap-4">
        <PicturePicker
          picture={picture}
          disabled={sending}
          onChange={(chosen) => {
            forgetIds();
            setPicture(chosen);
          }}
        />
        <div ref={songBox}>
          <Field
            label="แนบเพลง"
            type="url"
            inputMode="url"
            placeholder="วางลิงก์เพลง"
            hint="ลิงก์จาก YouTube, Spotify หรือ Apple Music"
            value={songText}
            autoComplete="off"
            readOnly={sending}
            error={
              badSong && (songLeft || checked)
                ? "ใช้ลิงก์เต็มของเพลงจาก YouTube, Spotify หรือ Apple Music"
                : undefined
            }
            onBlur={() => setSongLeft(true)}
            onChange={(event) => {
              forgetIds();
              setSongText(event.target.value);
            }}
          />
        </div>
      </div>

      <fieldset disabled={sending} className="-mx-1 mt-8 min-w-0">
        <legend className="mb-1 leading-6 font-bold">ลงชื่อไหม</legend>
        <div className="flex flex-col gap-1">
          {myName && (
            <Choice
              name="signed"
              checked={signed}
              onChange={() => {
                forgetIds();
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
              forgetIds();
              setSigned(false);
            }}
          >
            ไม่ระบุชื่อ
          </Choice>
        </div>
        <p className="mt-1.5 text-sm leading-[22px]">
          {!myName && "ยังไม่มีชื่อเล่นของคุณในรายชื่อ Staff เลยลงชื่อไม่ได้ "}
          {!signed &&
            "ระบบไม่เก็บว่าใครส่ง แม้แต่ผู้ดูแลก็ไม่เห็น ถ้าเปลี่ยนใจ ดึงกลับได้จากเบราว์เซอร์นี้เท่านั้น"}
          {!signed && picture && " ดูด้วยว่าในรูปมีอะไรที่บอกว่าเป็นคุณไหม"}
        </p>
      </fieldset>

      <div className="mt-auto pt-6">
        <div role="alert" className="mb-3 empty:hidden">
          {problem && problem !== signedOut && (
            <div className="surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
              <p className="text-base leading-7 font-bold">ยังส่งไม่สำเร็จ</p>
              <p>{problem}</p>
            </div>
          )}
        </div>
        {problem === signedOut && (
          <SessionExpired onClose={() => setProblem(undefined)} />
        )}
        <SendButton sending={sending}>
          {problem
            ? "ส่งอีกครั้ง"
            : to.length > 1
              ? `ส่งคำขอบคุณถึง ${to.length} คน`
              : "ส่งคำขอบคุณ"}
        </SendButton>
      </div>
    </form>
  );
}
