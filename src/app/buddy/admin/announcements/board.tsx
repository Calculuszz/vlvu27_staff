"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { When } from "@/app/news/parts";
import { TextBox } from "@/components/text-box";
import {
  Choice,
  Field,
  mainButton,
  plainButton,
  quietButton,
  Tag,
} from "@/components/ui";
import { problemsOf } from "@/lib/announcements/check";
import {
  type AdminAnnouncement,
  type AnnouncementInput,
  MAX_BODY,
  MAX_PLACE,
  MAX_TITLE,
} from "@/lib/announcements/schema";
import { list, startOf } from "@/lib/announcements/when";
import {
  cancelAnnouncement,
  deleteAnnouncement,
  saveAnnouncement,
} from "./actions";
import { CancelDialog } from "./cancel-dialog";
import { PicturePicker } from "./picture-picker";
import { Preview } from "./preview";

type Draft = Omit<AnnouncementInput, "id"> & { id?: string };

const blank: Draft = {
  id: undefined,
  kind: "event",
  title: "",
  body: "",
  day: null,
  clock: null,
  place: "",
  picture: null,
};
const fields = ["title", "body", "day", "clock", "place", "picture"] as const;

const kinds = [
  { id: "event", name: "กิจกรรม onsite", note: "ขึ้นบนเพจเจอร์" },
  { id: "news", name: "ข่าวจาก HR", note: "ขึ้นในประกาศ" },
] as const;

/** What the form changes of an announcement. */
function draftOf(item: AdminAnnouncement): AnnouncementInput {
  const { id, kind, title, body, day, clock, place, picture } = item;
  return { id, kind, title, body, day, clock, place, picture };
}

function status({ published, cancelled }: AdminAnnouncement) {
  if (cancelled) return { tone: "danger", name: "ยกเลิกแล้ว" } as const;
  if (published) return { tone: "ok", name: "Staff เห็นแล้ว" } as const;
  return { tone: "plain", name: "ร่าง" } as const;
}

function Item({
  item,
  busy,
  onEdit,
  onCancel,
  onHide,
  onDelete,
}: {
  item: AdminAnnouncement;
  busy: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onHide: () => void;
  onDelete: () => void;
}) {
  const { tone, name } = status(item);
  const actions = item.cancelled
    ? []
    : [
        { name: "แก้ไข", run: onEdit },
        !item.published
          ? { name: "ลบร่าง", run: onDelete }
          : item.kind === "event"
            ? { name: "ยกเลิกกิจกรรม", run: onCancel }
            : { name: "เอาลง", run: onHide },
      ];
  return (
    <li
      className={`px-6 py-5 wrap-anywhere ${item.published && !item.cancelled ? "surface-paper-mist" : "surface-paper"}`}
    >
      <Tag tone={tone}>{name}</Tag>
      <h3 className="mt-2 text-xl leading-[30px] font-bold">
        {item.title || (item.kind === "event" ? "ยังไม่มีชื่อ" : "ยังไม่มีหัวข้อ")}
      </h3>
      <p>
        {item.kind === "news" ? (
          "ข่าวจาก HR"
        ) : item.day && item.clock ? (
          <>
            <When
              event={{
                starts_at: startOf(item.day, item.clock),
                previous_starts_at: null,
                place: item.place,
                previous_place: null,
              }}
            />
            {item.place && ` ที่ ${item.place}`}
          </>
        ) : (
          "กิจกรรม onsite ที่ยังไม่มีวันหรือเวลา"
        )}
      </p>
      {actions.length > 0 && (
        <div className="mt-1 -ml-3 flex flex-wrap">
          {actions.map((action) => (
            <button
              key={action.name}
              type="button"
              disabled={busy}
              className={quietButton}
              onClick={action.run}
            >
              {action.name}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

export function AnnouncementsBoard({
  header,
  items,
}: {
  header: React.ReactNode;
  items: AdminAnnouncement[];
}) {
  const [draft, setDraft] = useState(blank);
  /** When someone last tried to publish. Shows what is missing since then. */
  const [tried, setTried] = useState<Date>();
  const [problem, setProblem] = useState<string>();
  const [notice, setNotice] = useState<string>();
  /** Whether the last try was kept as a draft. */
  const [kept, setKept] = useState(false);
  const [cancelling, setCancelling] = useState<AdminAnnouncement>();
  const [busy, startWork] = useTransition();
  const [uploading, setUploading] = useState(false);
  /** The picture belongs to what is in the form, so that has to stay there. */
  const locked = busy || uploading;
  const form = useRef<HTMLFormElement>(null);

  const stored = items.find(({ id }) => id === draft.id);
  const live = stored?.published ? stored : undefined;
  const event = draft.kind === "event";
  const problems = tried ? problemsOf(draft, tried, live) : {};
  const refused = tried && Object.keys(problems).length > 0;
  const empty = fields.every((field) => !draft[field]);
  const changed = stored
    ? draft.kind !== stored.kind ||
      fields.some((field) => draft[field] !== stored[field])
    : !empty;
  const moved =
    live &&
    event &&
    draft.day &&
    draft.clock &&
    (draft.day !== live.day || draft.clock !== live.clock);

  const names = {
    title: event ? "ชื่อกิจกรรม" : "หัวข้อข่าว",
    day: "วันที่",
    clock: "เวลา",
    place: "สถานที่",
    body: "รายละเอียด",
  };

  function change(patch: Partial<Draft>) {
    setDraft((now) => ({ ...now, ...patch }));
    setNotice(undefined);
    // What was kept is no longer what is in the form.
    setKept(false);
  }

  function start(next: Draft) {
    setDraft(next);
    setTried(undefined);
    setProblem(undefined);
    setKept(false);
  }

  function open(next: Draft) {
    if (changed && !window.confirm("ทิ้งข้อความที่ยังไม่ได้บันทึกไหม")) return;
    start(next);
    setNotice(undefined);
    form.current?.querySelector<HTMLElement>("input[type=text]")?.focus();
  }

  function work(
    run: () => Promise<string | undefined>,
    success: string | undefined,
    after?: () => void,
  ) {
    setNotice(undefined);
    setProblem(undefined);
    startWork(async () => {
      let refusal: string | undefined;
      try {
        refusal = await run();
      } catch {
        refusal = "เชื่อมต่อไม่ได้ ข้อมูลยังอยู่ครบ ลองอีกครั้ง";
      }
      // Together with the new list from the server.
      startWork(() => {
        setProblem(refusal);
        if (refusal) return;
        setNotice(success);
        after?.();
      });
    });
  }

  function save(
    publish: boolean,
    success: string | undefined,
    after: () => void,
  ) {
    const { id, kind, title, body, day, clock, place, picture } = draft;
    const next = {
      // Kept between tries, so one that did arrive is not stored twice.
      id: id ?? crypto.randomUUID(),
      kind,
      title: title.trim(),
      body: body.trim(),
      day: event ? day : null,
      clock: event ? clock : null,
      place: event ? place.trim() : "",
      picture: event ? picture : null,
    };
    setDraft(next);
    work(() => saveAnnouncement(next, publish), success, after);
  }

  function submit(submitted: React.SubmitEvent<HTMLFormElement>) {
    submitted.preventDefault();
    if (locked) return;
    const now = new Date();
    const wrong = Object.keys(problemsOf(draft, now, live));
    if (wrong.length === 0) {
      setTried(undefined);
      save(
        true,
        live ? "ลงฉบับที่แก้แล้ว Staff เห็นแล้ว" : "ลงประกาศแล้ว Staff เห็นแล้ว",
        () => start(blank),
      );
      return;
    }
    setTried(now);
    setNotice(undefined);
    form.current?.querySelector<HTMLElement>(`[name=${wrong[0]}]`)?.focus();
    // Nothing that was typed gets lost. What Staff see must not become a draft.
    if (!live && !empty) save(false, undefined, () => setKept(true));
  }

  return (
    <>
      <form ref={form} noValidate onSubmit={submit}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          {header}
          <div className="flex flex-col gap-2 lg:items-end lg:pt-4">
            <div className="flex flex-wrap gap-2">
              {!live && (
                <button
                  type="button"
                  disabled={locked || empty}
                  className={plainButton}
                  onClick={() =>
                    save(false, "บันทึกร่างแล้ว Staff ยังไม่เห็น", () =>
                      setTried(undefined),
                    )
                  }
                >
                  บันทึกร่าง
                </button>
              )}
              <button type="submit" disabled={locked} className={mainButton}>
                {live ? "ลงฉบับที่แก้" : "ลงประกาศ"}
              </button>
            </div>
            <div role="status" className="font-bold empty:hidden">
              {busy
                ? "กำลังบันทึก…"
                : uploading
                  ? "รอรูปอัปโหลดเสร็จก่อน แล้วค่อยบันทึกหรือลงประกาศ"
                  : notice}
            </div>
          </div>
        </div>

        <div role="alert" className="empty:hidden">
          {(refused || (problem && !cancelling)) && !busy && (
            <div className="mt-5 flex min-h-[86px] gap-3 surface-outline bg-danger-soft px-[13px] py-3 [border-image-source:url(/textures/outline-error.png)]!">
              <Image
                src="/icons/warning.svg"
                alt=""
                width={24}
                height={24}
                className="shrink-0 self-start"
              />
              <div className="text-[15px] leading-[25px]">
                <p className="text-base leading-6 font-bold text-danger">
                  {refused ? "ยังลงประกาศไม่ได้" : problem}
                </p>
                {refused && (
                  <p>
                    แก้
                    {list(
                      Object.keys(problems).map(
                        (field) => names[field as keyof typeof problems],
                      ),
                    )}
                    ก่อน{" "}
                    {live
                      ? "สิ่งที่แก้ยังอยู่ในหน้านี้ และ Staff ยังเห็นฉบับเดิม"
                      : kept
                        ? "ข้อมูลที่กรอกเก็บเป็นร่างให้แล้ว และ Staff ยังไม่เห็น"
                        : "Staff ยังไม่เห็น"}
                  </p>
                )}
                {refused && problem && <p>ยังเก็บเป็นร่างไม่ได้ {problem}</p>}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 grid items-start gap-x-[51px] gap-y-6 lg:grid-cols-[minmax(0,491px)_minmax(0,400px)]">
          <div className="flex min-w-0 flex-col gap-3.5">
            {stored && (
              <div className="flex flex-wrap items-center gap-x-3">
                <p>{live ? "กำลังแก้ประกาศที่ลงแล้ว" : "กำลังแก้ร่าง"}</p>
                <button
                  type="button"
                  disabled={locked}
                  className={quietButton}
                  onClick={() => open(blank)}
                >
                  เขียนประกาศใหม่
                </button>
              </div>
            )}
            <fieldset disabled={locked || Boolean(live)}>
              <legend className="leading-6 font-bold">ประเภท</legend>
              <div className="grid gap-x-3 sm:grid-cols-2">
                {kinds.map(({ id, name, note }) => (
                  <Choice
                    key={id}
                    name="kind"
                    note={note}
                    checked={draft.kind === id}
                    onChange={() => change({ kind: id })}
                  >
                    {name}
                  </Choice>
                ))}
              </div>
            </fieldset>
            <Field
              type="text"
              name="title"
              label={names.title}
              value={draft.title}
              error={problems.title}
              maxLength={MAX_TITLE}
              readOnly={busy}
              autoComplete="off"
              onChange={(input) => change({ title: input.target.value })}
            />
            {event && (
              <>
                <div className="grid grid-cols-2 items-start gap-3">
                  <Field
                    type="date"
                    name="day"
                    label="วันที่"
                    value={draft.day ?? ""}
                    error={problems.day}
                    readOnly={busy}
                    onChange={(input) =>
                      change({ day: input.target.value || null })
                    }
                  />
                  <Field
                    type="time"
                    name="clock"
                    label="เวลา"
                    value={draft.clock ?? ""}
                    error={problems.clock}
                    readOnly={busy}
                    onChange={(input) =>
                      change({ clock: input.target.value || null })
                    }
                  />
                </div>
                {moved && (
                  <p
                    role="status"
                    className="px-4 py-2 text-[15px] leading-6 surface-slip-danger"
                  >
                    Staff จะเห็นเวลาเดิมขีดฆ่า คู่กับเวลาใหม่
                  </p>
                )}
                <Field
                  type="text"
                  name="place"
                  label="สถานที่"
                  placeholder="สถานที่จาก HR"
                  value={draft.place}
                  error={problems.place}
                  maxLength={MAX_PLACE}
                  readOnly={busy}
                  autoComplete="off"
                  onChange={(input) => change({ place: input.target.value })}
                />
              </>
            )}
            <TextBox
              name="body"
              label="รายละเอียด"
              placeholder={
                event ? "สิ่งที่ต้องเตรียม และกำหนดการ" : "ข่าวที่ HR อยากบอก Staff"
              }
              max={MAX_BODY}
              value={draft.body}
              error={problems.body}
              readOnly={busy}
              onChange={(input) => change({ body: input.target.value })}
            />
          </div>
          <div className="flex min-w-0 flex-col max-lg:max-w-[400px]">
            <section aria-label="ตัวอย่างที่ Staff เห็น">
              <div className={event ? "rotate-3" : "mt-7"}>
                <Preview
                  draft={draft}
                  live={live}
                  waiting={
                    (problems.day || problems.clock) && draft.day && draft.clock
                      ? `[รอ${problems.day ? "วันที่" : "เวลา"}ที่ถูก]`
                      : undefined
                  }
                />
              </div>
              <p className="mt-2.5 text-center text-sm leading-[22px] text-ink-muted">
                ตัวอย่างที่ Staff เห็นใน Overview
              </p>
            </section>
            {event && (
              <div className="mt-3 self-center">
                <PicturePicker
                  picture={draft.picture}
                  disabled={busy}
                  uploading={uploading}
                  onUploading={setUploading}
                  onChange={(picture) => change({ picture })}
                />
              </div>
            )}
          </div>
        </div>
      </form>

      {items.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[21px] leading-8 font-bold">ประกาศที่เขียนไว้</h2>
          <ul className="mt-3 grid items-start gap-4 md:grid-cols-2">
            {items.map((item) => {
              return (
                <Item
                  key={item.id}
                  item={item}
                  busy={locked}
                  onEdit={() => open(draftOf(item))}
                  onCancel={() => {
                    setProblem(undefined);
                    setCancelling(item);
                  }}
                  onHide={() =>
                    work(
                      () => saveAnnouncement(draftOf(item), false),
                      "เอาลงแล้ว เก็บไว้เป็นร่าง",
                    )
                  }
                  onDelete={() => {
                    if (!window.confirm("ลบร่างนี้ไหม ลบแล้วเอากลับมาไม่ได้")) return;
                    work(
                      () => deleteAnnouncement(item.id),
                      "ลบร่างแล้ว",
                      () => item.id === draft.id && start(blank),
                    );
                  }}
                />
              );
            })}
          </ul>
        </section>
      )}

      {cancelling && (
        <CancelDialog
          title={cancelling.title}
          busy={busy}
          problem={problem}
          onClose={() => {
            setCancelling(undefined);
            setProblem(undefined);
          }}
          onCancel={(reason) =>
            work(
              () => cancelAnnouncement(cancelling.id, reason),
              "ยกเลิกแล้ว Staff เห็นว่ากิจกรรมนี้ยกเลิก",
              () => {
                setCancelling(undefined);
                if (cancelling.id === draft.id) start(blank);
              },
            )
          }
        />
      )}
    </>
  );
}
