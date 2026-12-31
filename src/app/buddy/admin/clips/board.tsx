"use client";

import { useRef, useState, useTransition } from "react";
import {
  ErrorText,
  Field,
  mainButton,
  quietButton,
  Tag,
} from "@/components/ui";
import { readClipLink } from "@/lib/clips/link";
import { type AdminClip, MAX_CAPTION } from "@/lib/clips/schema";
import { Player } from "../../tok/player";
import { keepClip, moveClip, saveClip, setClipHidden } from "./actions";

type Draft = {
  link: string;
  caption: string;
  /** The clip that is being changed. Its video stays. */
  item?: AdminClip;
};

const blank: Draft = { link: "", caption: "" };
const linkProblems = {
  short:
    "ลิงก์สั้นไม่มีเลขของคลิป เปิดลิงก์นี้ในเบราว์เซอร์ รอให้คลิปขึ้น แล้วคัดลอกลิงก์เต็มจากช่องที่อยู่",
  unknown: "ใช้ลิงก์เต็มของคลิปใน TikTok เช่น https://www.tiktok.com/@ชื่อ/video/ตัวเลข",
};

const Preview = ({ video, title }: { video?: string; title: string }) => {
  const [failure, setFailure] = useState<"gone" | "stuck">();
  return (
    <div className="mx-auto w-fit max-w-full px-[33px] py-[17px] surface-paper max-[350px]:px-5">
      <div className="relative grid h-[450px] w-[240px] max-w-full place-items-center bg-ci-lilac p-4 text-center leading-7 font-semibold">
        <p role={failure && "alert"}>
          {!video
            ? "วางลิงก์แล้วคลิปจะขึ้นตรงนี้"
            : failure === "gone"
              ? "TikTok ไม่พบคลิปนี้ อาจถูกลบหรือตั้งเป็นส่วนตัว"
              : failure
                ? "TikTok ยังไม่ตอบ ตรวจอินเทอร์เน็ต แล้วลองใหม่"
                : "กำลังเปิดคลิป…"}
        </p>
        {video && !failure && (
          <Player video={video} title={title} onFail={setFailure} />
        )}
      </div>
    </div>
  );
};

function Item({
  item,
  number,
  last,
  busy,
  onEdit,
  onKeep,
  onHide,
  onMove,
}: {
  item: AdminClip;
  number: number;
  last: boolean;
  busy: boolean;
  onEdit: () => void;
  onKeep: () => void;
  onHide: (hidden: boolean) => void;
  onMove: (up: boolean) => void;
}) {
  const button = (name: string, onClick: () => void, off = false) => (
    <button
      type="button"
      aria-label={`${name} ${item.caption}`}
      disabled={busy || off}
      className={quietButton}
      onClick={onClick}
    >
      {name}
    </button>
  );
  return (
    <li
      className={`px-6 py-5 wrap-anywhere ${item.hidden ? "surface-paper" : "surface-paper-mist"}`}
    >
      <div className="flex flex-wrap gap-1">
        <Tag tone={item.hidden ? "plain" : "ok"}>
          {item.hidden ? "ซ่อนอยู่" : "Staff เห็นแล้ว"}
        </Tag>
        {item.failed && <Tag tone="danger">Staff เปิดไม่ได้</Tag>}
      </div>
      <h3 className="mt-2 text-xl leading-[30px] font-bold">
        {number}. {item.caption}
      </h3>
      {item.failed && (
        <p>TikTok แจ้งว่าไม่พบคลิปนี้ กดดูตัวอย่างเพื่อตรวจ แล้วซ่อน หรือบอกว่ายังเปิดได้</p>
      )}
      <div className="mt-1 -ml-3 flex flex-wrap">
        {button("ดูตัวอย่างและแก้", onEdit)}
        {item.failed && button("ยังเปิดได้", onKeep)}
        {item.hidden
          ? button("เลิกซ่อน", () => onHide(false))
          : button("ซ่อน", () => onHide(true))}
        {button("เลื่อนขึ้น", () => onMove(true), number === 1)}
        {button("เลื่อนลง", () => onMove(false), last)}
      </div>
    </li>
  );
}

export function ClipsBoard({ items }: { items: AdminClip[] }) {
  const [draft, setDraft] = useState(blank);
  /** Shows what is missing since someone tried to save. */
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, startWork] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  /** Kept between tries, so a clip that did arrive is not stored twice. */
  const newId = useRef<string>(undefined);

  const { item } = draft;
  const read = item ? { video: item.video } : readClipLink(draft.link);
  const video = "video" in read ? read.video : undefined;
  const twin = item ? -1 : items.findIndex((one) => one.video === video);
  const linkProblem =
    "problem" in read
      ? draft.link.trim()
        ? linkProblems[read.problem]
        : tried
          ? "วางลิงก์ของคลิปก่อน"
          : undefined
      : twin >= 0
        ? `มีคลิปนี้แล้ว ลำดับที่ ${twin + 1}${items[twin]!.hidden ? " ซึ่งซ่อนอยู่" : ""}`
        : undefined;
  const captionProblem =
    tried && !draft.caption.trim() ? "ใส่ชื่อคลิปที่ Staff จะเห็น" : undefined;

  function start(next: Draft) {
    setDraft(next);
    setTried(false);
    newId.current = undefined;
  }

  function work(
    run: () => Promise<string | undefined>,
    success: string,
    after?: () => void,
  ) {
    setNotice(undefined);
    setProblem(undefined);
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = await run();
      } catch {
        refused = "เชื่อมต่อไม่ได้ ข้อมูลยังอยู่ครบ ลองอีกครั้ง";
      }
      // Together with the new list from the server.
      startWork(() => {
        if (refused) return setProblem(refused);
        setNotice(success);
        after?.();
      });
    });
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    setNotice(undefined);
    const caption = draft.caption.trim();
    if (!video || twin >= 0 || !caption) {
      const wrong = !video || twin >= 0 ? "link" : "caption";
      form.current?.querySelector<HTMLElement>(`[name=${wrong}]`)?.focus();
      return;
    }
    newId.current ??= crypto.randomUUID();
    const id = item?.id ?? newId.current;
    work(
      () => saveClip({ id, video, caption }),
      item ? "แก้ชื่อคลิปแล้ว" : "เพิ่มคลิปแล้ว Staff เห็นเป็นคลิปสุดท้าย",
      () => start(blank),
    );
  }

  return (
    <>
      <div className="mt-5 grid items-start gap-x-[51px] gap-y-6 lg:grid-cols-[minmax(0,491px)_minmax(0,400px)]">
        <form
          ref={form}
          noValidate
          className="flex min-w-0 flex-col gap-3.5"
          onSubmit={submit}
        >
          {item ? (
            <div className="flex flex-wrap items-center gap-x-3">
              <p>กำลังแก้คลิปที่มีอยู่แล้ว</p>
              <button
                type="button"
                disabled={busy}
                className={quietButton}
                onClick={() => start(blank)}
              >
                เพิ่มคลิปใหม่แทน
              </button>
            </div>
          ) : (
            <Field
              type="url"
              name="link"
              label="ลิงก์คลิปจาก TikTok"
              hint="เว็บเก็บแค่เลขของคลิป ไม่เก็บว่าใครแชร์ลิงก์มา"
              value={draft.link}
              error={linkProblem}
              readOnly={busy}
              autoComplete="off"
              onChange={(event) =>
                setDraft({ ...draft, link: event.target.value })
              }
            />
          )}
          <Field
            type="text"
            name="caption"
            label="ชื่อคลิป"
            hint={`Staff เห็นใต้คลิปและในแชท ไม่เกิน ${MAX_CAPTION} ตัวอักษร`}
            value={draft.caption}
            error={captionProblem}
            maxLength={MAX_CAPTION}
            readOnly={busy}
            autoComplete="off"
            onChange={(event) =>
              setDraft({ ...draft, caption: event.target.value })
            }
          />
          <button
            type="submit"
            disabled={busy}
            className={`${mainButton} mt-1 self-start`}
          >
            {item ? "บันทึกชื่อคลิป" : "เพิ่มคลิป"}
          </button>
          <div role="status" className="font-bold empty:hidden">
            {busy ? "กำลังบันทึก…" : notice}
          </div>
          <div role="alert" className="flex empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
        </form>
        <section aria-label="ตัวอย่างที่ Staff เห็น" className="min-w-0">
          <Preview
            key={video}
            video={video}
            title={draft.caption.trim() || "ตัวอย่าง"}
          />
        </section>
      </div>

      <section className="mt-10">
        <h2 className="text-[21px] leading-8 font-bold">คลิปทั้งหมด</h2>
        {items.length === 0 ? (
          <p className="mt-1">
            ยังไม่มีคลิป หน้าแรกของ Staff จะยังไม่มี Vid Love Tok จนกว่าจะเพิ่มคลิปแรก
          </p>
        ) : (
          <ol className="mt-3 grid items-start gap-4 md:grid-cols-2">
            {items.map((one, index) => (
              <Item
                key={one.id}
                item={one}
                number={index + 1}
                last={index === items.length - 1}
                busy={busy}
                onEdit={() => {
                  start({ link: "", caption: one.caption, item: one });
                  setNotice(undefined);
                  form.current?.scrollIntoView({ block: "center" });
                }}
                onKeep={() =>
                  work(() => keepClip(one.id), "เอาป้าย Staff เปิดไม่ได้ออกแล้ว")
                }
                onHide={(hidden) =>
                  work(
                    () => setClipHidden(one.id, hidden),
                    hidden ? "ซ่อนแล้ว Staff ไม่เห็นคลิปนี้" : "Staff เห็นคลิปนี้แล้ว",
                  )
                }
                onMove={(up) => work(() => moveClip(one.id, up), "เลื่อนลำดับแล้ว")}
              />
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
