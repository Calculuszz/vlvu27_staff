"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { preload } from "react-dom";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { Sheet } from "@/components/sheet";
import {
  Choice,
  ErrorText,
  Field,
  focusRing,
  mainButton,
  Page,
  plainButton,
  quietButton,
  sticker,
} from "@/components/ui";
import { alias as aliasRules } from "@/lib/buddy-profile/schema";
import { type Draft, keepDraft, readDraft } from "@/lib/letters/draft";
import { MAX_LETTER } from "@/lib/letters/schema";
import { type Chat, partnerName } from "@/lib/messages/schema";
import { signedOut } from "@/lib/staff/messages";
import { PairSwitch } from "../../../pair-switch";
import { sendLetter } from "../actions";
import { ClosedEnvelope, OpenEnvelope } from "../pictures";

const letters = "/buddy/messages/letters";
const title = "เขียนจดหมายลับ";
/** How long someone stops writing before the draft is kept. */
const PAUSE = 1000;

function Sent({ partner, name }: { partner: string; name: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  // This replaces the form, so tell screen readers where they are.
  useEffect(() => {
    scrollTo(0, 0);
    heading.current?.focus();
  }, []);

  return (
    <Page title={title} back={{ href: letters, label: "กลับไปที่จดหมายลับ" }}>
      <div aria-hidden className="relative -mt-7 h-[452px]">
        <Image
          src="/paper-plane.png"
          alt=""
          width={120}
          height={97}
          loading="eager"
          className={`idle-fly ${sticker} absolute top-[50px] left-[calc(50%+53px)] rotate-8`}
        />
        <ClosedEnvelope className="absolute top-[162px] left-[calc(50%-181px)] w-[362px] idle-float -rotate-5" />
      </div>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-[34px] leading-[48px] font-bold outline-none"
      >
        ส่งแล้ว
      </h1>
      <p className="-mt-px wrap-anywhere">
        {partner}จะเห็นซองใหม่ในหน้าจดหมายลับ คุณส่งในชื่อ {name}
      </p>
      <Link href={letters} className={`${mainButton} mt-[59px]`}>
        กลับไปที่จดหมายลับ
      </Link>
    </Page>
  );
}

/** Not one of the names to choose from: the real name comes on top of it. */
function RealName({
  reveal,
  checked,
  onChange,
}: {
  reveal?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const day =
    reveal === "now"
      ? "ถึงวันเฉลยแล้ว คู่จะเห็นทันที"
      : `ใช้ได้ในวันเฉลย ${reveal ?? "รอ HR บอกวัน"}`;
  return (
    <label
      className={`-mx-1.5 flex min-h-[94px] cursor-pointer items-start gap-3 px-[21px] pt-[19px] pb-[23px] ${focusRing} ${checked ? "surface-paper-blush" : "border border-transparent text-ink-muted"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        className="sr-only"
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        className={`grid size-[30px] shrink-0 place-items-center ${checked ? "" : "opacity-55"}`}
      >
        <Image
          src={checked ? "/heart.png" : "/textures/crayon-ring.png"}
          alt=""
          width={checked ? 38 : 26}
          height={checked ? 36 : 26}
          className={checked ? "max-w-none -rotate-6" : ""}
        />
      </span>
      <span>
        <b className="block leading-7">ชื่อจริง</b>
        <span className="block text-sm leading-[22px]">
          {checked && reveal !== "now" ? "คู่จะเห็นชื่อจริงหลังวันเฉลยเท่านั้น" : day}
        </span>
      </span>
    </label>
  );
}

function LeaveSheet({
  onKeep,
  onDelete,
  onClose,
}: {
  onKeep: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="เก็บจดหมายไว้ไหม" onClose={onClose}>
      <p className="mt-3">จดหมายฉบับนี้ยังไม่ได้ส่ง เก็บไว้แล้วกลับมาเขียนต่อได้</p>
      <div className="mt-[11px] flex flex-col gap-2">
        <button type="button" className={mainButton} onClick={onKeep}>
          เก็บไว้เขียนต่อ
        </button>
        <button type="button" className={plainButton} onClick={onClose}>
          กลับไปเขียน
        </button>
        <button
          type="button"
          className={`${quietButton} self-center`}
          onClick={onDelete}
        >
          ลบทิ้ง
        </button>
      </div>
    </Sheet>
  );
}

type Props = {
  account: string;
  alias: string;
  chat: Chat;
  chats: Chat[];
  /** The day of the reveal, `now` after it, or nothing before HR has said. */
  reveal?: string;
};

function Form({
  account,
  alias,
  chat,
  chats,
  reveal,
  kept,
  ready,
}: Props & {
  /** Whether the draft was looked for. What is typed before that would be lost. */
  ready: boolean;
  /** What was written before, in this browser. */
  kept?: Draft;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(
    kept ?? { id: "", body: "", name: null, showRealName: false },
  );
  const [checked, setChecked] = useState(false);
  const [problem, setProblem] = useState<{ name?: string; other?: string }>();
  const [leaving, setLeaving] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, startSending] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  const nameBox = useRef<HTMLDivElement>(null);
  /** What still has to be kept. */
  const unkept = useRef<Draft>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/warning.svg", { as: "image" });

  const keep = useCallback(() => {
    clearTimeout(timer.current);
    if (unkept.current) keepDraft(account, chat.id, unkept.current);
    unkept.current = undefined;
  }, [account, chat.id]);

  // Someone may leave before the pause is over. Phones close a tab in the
  // background without telling it.
  useEffect(() => {
    document.addEventListener("visibilitychange", keep);
    window.addEventListener("pagehide", keep);
    return () => {
      document.removeEventListener("visibilitychange", keep);
      window.removeEventListener("pagehide", keep);
      keep();
    };
  }, [keep]);

  const partner = partnerName(chat);
  const { body, name, showRealName } = draft;
  const empty = !body.trim();
  const left = MAX_LETTER - body.length;
  const parsedName = name === null ? undefined : aliasRules.safeParse(name);
  const badName =
    parsedName && !parsedName.success
      ? name?.trim()
        ? parsedName.error.issues[0]?.message
        : "พิมพ์ชื่อที่จะลงในฉบับนี้"
      : undefined;

  function change(part: Partial<Draft>) {
    // Another letter now. With the old ID, one that did arrive before the
    // connection dropped would be taken for this one.
    const next = { ...draft, ...part, id: crypto.randomUUID() };
    setDraft(next);
    setProblem(undefined);
    unkept.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(keep, PAUSE);
  }

  function forget() {
    clearTimeout(timer.current);
    unkept.current = undefined;
    keepDraft(account, chat.id);
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setChecked(true);
    if (empty) {
      box.current?.focus();
      return;
    }
    if (badName) {
      nameBox.current?.querySelector("input")?.focus();
      return;
    }
    keep();
    startSending(async () => {
      let refused: { name?: string; other?: string } | undefined;
      try {
        refused = await sendLetter({
          chat: chat.id,
          id: draft.id,
          body,
          signedAs: name ?? undefined,
          showRealName,
        });
      } catch {
        refused = { other: "เน็ตหลุดระหว่างส่ง จดหมายยังอยู่ครบ กดส่งอีกครั้งได้เลย" };
      }
      if (!refused) forget();
      startSending(() => {
        setProblem(refused);
        setSent(!refused);
      });
    });
  }

  if (sent) return <Sent partner={partner} name={parsedName?.data ?? alias} />;

  const nameError = problem?.name ?? (checked ? badName : undefined);
  return (
    <Page
      title={title}
      back={{
        href: letters,
        label: "กลับไปที่จดหมายลับ",
        onClick: (event) => {
          if (empty) return;
          event.preventDefault();
          if (!sending) setLeaving(true);
        },
      }}
      action={
        chats.length > 1 &&
        !sending && (
          <PairSwitch
            chat={chat}
            chats={chats}
            title="เขียนถึงใคร"
            page="/buddy/messages/letters/new"
          />
        )
      }
    >
      <h1 className="sr-only">
        {title}ถึง {partner}
      </h1>
      <form noValidate onSubmit={submit} className="relative flex flex-col">
        <OpenEnvelope className="pointer-events-none absolute -top-[38px] left-[calc(50%+19px)] w-[210px] rotate-12" />
        <div className="relative mt-1.5 mr-[14px] -ml-3 px-[22px] pt-[59px] pb-[30px] font-hand text-lg surface-page">
          <p className="leading-[31px] wrap-anywhere">ถึง {partner}</p>
          <textarea
            ref={box}
            rows={8}
            value={body}
            maxLength={MAX_LETTER}
            autoComplete="off"
            readOnly={sending || !ready}
            aria-label={`จดหมายถึง ${partner}`}
            aria-invalid={checked && empty}
            aria-describedby={checked && empty ? "letter-error" : undefined}
            placeholder="เล่าอะไรก็ได้ ยาวแค่ไหนก็ได้"
            className="block field-sizing-content min-h-[272px] w-full resize-none ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
            onChange={(event) => change({ body: event.target.value })}
          />
        </div>
        <div role="alert" className="mt-1.5 flex empty:hidden">
          {checked && empty && (
            <ErrorText id="letter-error">เขียนจดหมายก่อนส่ง</ErrorText>
          )}
        </div>
        {left <= 200 && (
          <p
            role="status"
            className="mt-1.5 text-sm leading-[22px] text-ink-muted"
          >
            พิมพ์ได้อีก {left} ตัวอักษร
          </p>
        )}
        {kept && (
          <p role="status" className="mt-1.5 -mb-4 text-sm leading-[22px]">
            มีร่างที่เขียนค้างไว้ เขียนต่อได้เลย
          </p>
        )}

        <fieldset
          disabled={sending}
          className="-mx-1.5 mt-8 min-w-0 disabled:[&_label]:text-ink-muted disabled:[&_label]:filter-none! disabled:[&_label]:[border-image-source:none]! disabled:[&_label_img]:opacity-55"
        >
          <legend className="leading-6 font-bold">ลงชื่อว่า</legend>
          <Choice
            name="signed"
            className="min-h-[67px] py-4"
            checked={name === null}
            onChange={() => change({ name: null })}
          >
            {alias}
          </Choice>
          <Choice
            name="signed"
            className="-mt-2 min-h-[67px] py-4"
            checked={name !== null}
            onChange={() => {
              change({ name: "" });
              requestAnimationFrame(() =>
                nameBox.current?.querySelector("input")?.focus(),
              );
            }}
          >
            ตั้งชื่อใหม่เฉพาะฉบับนี้
          </Choice>
          {name !== null && (
            <div ref={nameBox} className="mt-1 mb-3 px-1.5">
              <Field
                label="ชื่อในฉบับนี้"
                value={name}
                autoComplete="off"
                placeholder="เช่น คนแอบมองจากชั้นสอง"
                hint="2 ถึง 20 ตัวอักษร คู่ของคุณรู้ว่าจดหมายมาจากคุณที่เป็นคู่กัน"
                error={nameError}
                onChange={(event) => change({ name: event.target.value })}
              />
            </div>
          )}
          <div className="-mt-2">
            <RealName
              reveal={reveal}
              checked={showRealName}
              onChange={(value) => change({ showRealName: value })}
            />
          </div>
        </fieldset>

        <div className="-mx-1.5 mt-1.5">
          <div role="alert" className="mb-3 empty:hidden">
            {problem?.other && problem.other !== signedOut && (
              <div className="surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
                <p className="text-base leading-7 font-bold">ยังส่งไม่สำเร็จ</p>
                <p>{problem.other}</p>
              </div>
            )}
          </div>
          <SendButton sending={sending}>ปิดซองแล้วส่ง</SendButton>
        </div>
      </form>
      {problem?.other === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
      {leaving && (
        <LeaveSheet
          onKeep={() => {
            keep();
            router.push(letters);
          }}
          onDelete={() => {
            forget();
            router.push(letters);
          }}
          onClose={() => setLeaving(false)}
        />
      )}
    </Page>
  );
}

const never = () => () => {};

/** The form, with the draft that this browser kept. */
export function WriteLetter(props: Props) {
  // The server does not know the draft, so start again once the browser is here.
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  // Next.js keeps a page that someone left. Whoever comes back gets a new form
  // and not, for example, the letter that was sent.
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((count) => count + 1), []);
  return (
    <Form
      key={`${inBrowser} ${visit}`}
      {...props}
      ready={inBrowser}
      kept={inBrowser ? readDraft(props.account, props.chat.id) : undefined}
    />
  );
}
