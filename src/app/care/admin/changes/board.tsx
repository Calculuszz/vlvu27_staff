"use client";

import Image from "next/image";
import { useId, useRef, useState, useTransition } from "react";
import { type ChangeItem, MAX_TEXT } from "@/lib/changes/schema";
import { ChangePair } from "../../changes/pair";
import { focusRing, quietButton } from "../../ui";
import { ErrorText, mainButton, plainButton, Tag } from "../surveys/ui";
import { deleteChange, saveChange } from "./actions";

const checks = [
  "ไม่มีชื่อ ฝ่าย หรือเหตุการณ์ที่เดาตัวคนได้",
  "ไม่ได้คัดลอกข้อความจากความเห็นตรง ๆ",
];
const unchecked = checks.map(() => false);
const blank = { id: undefined, heard: "", done: "" };
type Draft = { id?: string; heard: string; done: string };

function TextBox({
  label,
  error,
  value,
  ...input
}: {
  label: string;
  error?: string;
  value: string;
} & React.ComponentProps<"textarea">) {
  const id = useId();
  const left = MAX_TEXT - value.length;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="leading-6 font-bold">
        {label}
      </label>
      <textarea
        {...input}
        id={id}
        value={value}
        maxLength={MAX_TEXT}
        rows={3}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : left <= 100 ? `${id}-left` : undefined
        }
        className="block field-sizing-content min-h-[124px] w-full resize-none surface-outline bg-surface px-3.5 py-[11px] outline-none placeholder:text-ink-muted"
      />
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
      {!error && left <= 100 && (
        <p id={`${id}-left`} className="text-sm leading-[22px]">
          พิมพ์ได้อีก {left} ตัวอักษร
        </p>
      )}
    </div>
  );
}

function Check({
  children,
  ...input
}: React.ComponentProps<"input"> & { checked: boolean }) {
  return (
    <label
      className={`-mx-1.5 flex min-h-[67px] cursor-pointer items-center gap-3 px-[22px] py-4 font-bold surface-paper ${focusRing}`}
    >
      <input {...input} type="checkbox" className="sr-only" />
      <span className="grid size-[30px] shrink-0 place-items-center bg-[url(/textures/crayon-box.png)] bg-size-[26px] bg-center bg-no-repeat">
        {input.checked && (
          <Image
            src="/textures/crayon-check.png"
            alt=""
            width={26}
            height={23}
          />
        )}
      </span>
      {children}
    </label>
  );
}

export function ChangesBoard({
  header,
  items,
}: {
  header: React.ReactNode;
  items: ChangeItem[];
}) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [checked, setChecked] = useState(unchecked);
  /** Shows what is missing, after trying to publish. */
  const [strict, setStrict] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, startWork] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const stored = items.find(({ id }) => id === draft.id);
  const { heard, done } = stored ?? blank;
  const changed = draft.heard !== heard || draft.done !== done;
  const complete =
    draft.heard.trim() && draft.done.trim() && checked.every(Boolean);

  function change(patch: Partial<Draft>) {
    setDraft({ ...draft, ...patch });
    // The checks were about the text as it was.
    setChecked(unchecked);
    setNotice(undefined);
  }

  function start(next: Draft) {
    setDraft(next);
    setChecked(unchecked);
    setStrict(false);
    setProblem(undefined);
  }

  function open(next: Draft) {
    if (changed && !window.confirm("ทิ้งข้อความที่ยังไม่ได้บันทึกไหม")) return;
    start(next);
    setNotice(undefined);
    form.current?.querySelector("textarea")?.focus();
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
        refused = "เชื่อมต่อไม่ได้ ข้อความยังอยู่ครบ ลองอีกครั้ง";
      }
      // Together with the new list from the server.
      startWork(() => {
        setProblem(refused);
        if (refused) return;
        setNotice(success);
        after?.();
      });
    });
  }

  function save(publish: boolean) {
    // Kept between tries, so one that did arrive is not stored twice.
    const next = {
      id: draft.id ?? crypto.randomUUID(),
      heard: draft.heard.trim(),
      done: draft.done.trim(),
    };
    setDraft(next);
    work(
      () => saveChange({ ...next, publish, confirmed: publish }),
      publish ? "ลงแล้ว Staff เห็นเรื่องนี้แล้ว" : "บันทึกร่างแล้ว Staff ยังไม่เห็น",
      () => (publish ? start(blank) : setStrict(false)),
    );
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (complete) return save(true);
    setStrict(true);
    setNotice(undefined);
    const fields = form.current?.querySelectorAll<HTMLElement>(
      "textarea, input[type=checkbox]",
    );
    const missing = [
      !draft.heard.trim(),
      !draft.done.trim(),
      ...checked.map((yes) => !yes),
    ].indexOf(true);
    fields?.[missing]?.focus();
  }

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="grid items-start gap-x-6 gap-y-4 xl:grid-cols-[minmax(0,1fr)_380px]"
      >
        {header}
        <div className="flex min-w-0 flex-col gap-4 xl:row-start-2">
          {stored && (
            <div className="flex flex-wrap items-center gap-x-3">
              <p>{stored.published ? "กำลังแก้เรื่องที่ลงแล้ว" : "กำลังแก้ร่าง"}</p>
              <button
                type="button"
                disabled={busy}
                className={quietButton}
                onClick={() => open(blank)}
              >
                เขียนเรื่องใหม่
              </button>
            </div>
          )}
          <TextBox
            label="คุณบอกว่า"
            value={draft.heard}
            readOnly={busy}
            placeholder="สรุปรวมหลายความเห็น ไม่คัดลอกคำพูดของใครคนเดียว"
            error={
              strict && !draft.heard.trim() ? "ใส่เรื่องที่ Staff บอกมา" : undefined
            }
            onChange={(event) => change({ heard: event.target.value })}
          />
          <TextBox
            label="เราทำแล้ว"
            value={draft.done}
            readOnly={busy}
            placeholder="เปลี่ยนอะไร เริ่มเมื่อไร"
            error={strict && !draft.done.trim() ? "ใส่สิ่งที่เปลี่ยนไปแล้ว" : undefined}
            onChange={(event) => change({ done: event.target.value })}
          />
          <fieldset disabled={busy}>
            <legend className="leading-6 font-bold">ตรวจก่อนลง</legend>
            {checks.map((label, index) => (
              <Check
                key={label}
                checked={checked[index] ?? false}
                aria-describedby={strict ? "checks-error" : undefined}
                onChange={(event) =>
                  setChecked(checked.with(index, event.target.checked))
                }
              >
                {label}
              </Check>
            ))}
            {strict && !checked.every(Boolean) && (
              <ErrorText id="checks-error">
                อ่านทวนแล้วติ๊กให้ครบทั้งสองข้อก่อนลง
              </ErrorText>
            )}
          </fieldset>
        </div>
        <div className="flex flex-col gap-2 xl:col-start-2 xl:row-start-1 xl:items-end xl:pt-3">
          <div className="flex flex-wrap gap-2">
            {!stored?.published && (
              <button
                type="button"
                disabled={busy || !(draft.heard.trim() || draft.done.trim())}
                className={plainButton}
                onClick={() => save(false)}
              >
                บันทึกร่าง
              </button>
            )}
            <button type="submit" disabled={busy} className={mainButton}>
              {stored?.published ? "ลงฉบับที่แก้" : "ลงให้ Staff เห็น"}
            </button>
          </div>
          <div role="status" className="font-bold empty:hidden">
            {busy ? "กำลังบันทึก…" : notice}
          </div>
          <div role="alert" className="flex empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
        </div>
        <section
          aria-label="ตัวอย่างที่ Staff เห็น"
          className="min-w-0 max-xl:max-w-[380px] xl:col-start-2 xl:row-start-2 xl:pt-3 xl:pl-4"
        >
          <ChangePair
            heard={draft.heard.trim() || "[สรุปเรื่องที่ Staff บอกมา]"}
            done={draft.done.trim() || "[สิ่งที่ปรับปรุง และเริ่มใช้เมื่อไร]"}
          />
          <p className="mt-4 text-sm leading-[22px] text-ink-muted">
            ตัวอย่างที่ Staff เห็น
          </p>
        </section>
      </form>

      {items.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[21px] leading-8 font-bold">เรื่องที่เขียนไว้</h2>
          <ul className="mt-3 grid items-start gap-4 md:grid-cols-2">
            {items.map((item) => (
              <li
                key={item.id}
                className={`px-6 py-5 ${item.published ? "surface-paper-mist" : "surface-paper"}`}
              >
                <Tag tone={item.published ? "ok" : "plain"}>
                  {item.published ? "Staff เห็นแล้ว" : "ร่าง"}
                </Tag>
                <dl className="mt-2 wrap-anywhere whitespace-pre-line">
                  <dt className="text-sm leading-[22px]">คุณบอกว่า</dt>
                  <dd>{item.heard || "ยังไม่ได้เขียน"}</dd>
                  <dt className="mt-2 text-sm leading-[22px]">เราทำแล้ว</dt>
                  <dd>{item.done || "ยังไม่ได้เขียน"}</dd>
                </dl>
                <div className="mt-1 -ml-3 flex flex-wrap">
                  <button
                    type="button"
                    disabled={busy}
                    className={quietButton}
                    onClick={() => open(item)}
                  >
                    แก้ไข
                  </button>
                  {item.published ? (
                    <button
                      type="button"
                      disabled={busy}
                      className={quietButton}
                      onClick={() =>
                        work(
                          () =>
                            saveChange({
                              ...item,
                              publish: false,
                              confirmed: false,
                            }),
                          "เอาลงแล้ว เก็บไว้เป็นร่าง",
                        )
                      }
                    >
                      เอาลง
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      className={quietButton}
                      onClick={() => {
                        if (!window.confirm("ลบร่างนี้ไหม ลบแล้วเอากลับมาไม่ได้"))
                          return;
                        work(
                          () => deleteChange(item.id),
                          "ลบร่างแล้ว",
                          () => item.id === draft.id && start(blank),
                        );
                      }}
                    >
                      ลบร่าง
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
