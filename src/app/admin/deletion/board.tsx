"use client";

import { useRef, useState, useTransition } from "react";
import type {
  DeletionDuty,
  DeletionItem,
  DeletionRecord,
} from "@/lib/deletion/data";
import { confirmWord } from "@/lib/deletion/schema";
import {
  ErrorText,
  Field,
  plainButton,
  Tag,
} from "../../care/admin/surveys/ui";
import { approveDeletion, deleteData } from "./actions";

const statusTags = {
  early: { tone: "busy", label: "ยังไม่ถึงกำหนด" },
  unfinished: { tone: "busy", label: "รอปิดรอบล่าสุด" },
  waiting: { tone: "busy", label: "รอหัวหน้า HR" },
  approved: { tone: "ok", label: "อนุมัติแล้ว" },
} as const;

const offline = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
const outlineButton =
  "surface-outline min-h-[54px] px-6 font-bold disabled:text-ink-muted";
const cell =
  "sm:border-b sm:border-line sm:py-3 sm:pr-3 sm:align-top sm:first:pl-3";

function Row({
  item,
  duty,
  busy,
  onPress,
}: {
  item: DeletionItem;
  duty: DeletionDuty;
  busy: boolean;
  onPress: () => void;
}) {
  const { tone, label } = statusTags[item.status];
  const action = duty === "admin" ? "ลบข้อมูล" : "อนุมัติ";
  const ready = item.status === (duty === "admin" ? "approved" : "waiting");
  return (
    <tr className="max-sm:flex max-sm:flex-col max-sm:items-start max-sm:gap-2 max-sm:border-b max-sm:border-line max-sm:py-4 max-sm:last:border-0 sm:last:*:border-0">
      <th scope="row" className={`${cell} text-left font-bold sm:w-[36%]`}>
        {item.name}
      </th>
      <td className={cell}>
        <span className="sm:hidden">ถึงกำหนดลบ </span>
        {item.due}
        {item.overdue && (
          <span className="block font-bold text-danger">เกินกำหนดแล้ว</span>
        )}
      </td>
      <td className={cell}>
        <Tag tone={tone}>{label}</Tag>
      </td>
      <td className={cell}>
        <button
          type="button"
          disabled={!ready || busy}
          aria-label={`${action} ${item.name}`}
          className={
            ready ? plainButton : `${outlineButton} disabled:opacity-100`
          }
          onClick={onPress}
        >
          {action}
        </button>
      </td>
    </tr>
  );
}

/** Asks once more. Nothing can be brought back after this. */
function Confirm({
  item,
  duty,
  onClose,
}: {
  item: DeletionItem;
  duty: DeletionDuty;
  onClose: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, startWork] = useTransition();
  const deleting = duty === "admin";
  const titleId = "deletion-confirm";

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const target = { kind: item.kind, ref: item.ref };
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = deleting
          ? await deleteData(target, typed)
          : await approveDeletion(target);
      } catch {
        refused = offline;
      }
      startWork(() => {
        if (refused) setProblem(refused);
        else onClose();
      });
    });
  }

  return (
    <dialog
      ref={(dialog) => {
        if (dialog && !dialog.open) dialog.showModal();
      }}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-[492px] bg-transparent text-ink backdrop:bg-[#3a22308c]"
      onCancel={(event) => {
        // Closing now would hide whether it worked.
        if (busy) event.preventDefault();
      }}
      onClose={onClose}
    >
      <form className="px-6 py-5 surface-paper" onSubmit={submit}>
        <h2 id={titleId} className="text-[25px] leading-[38px] font-bold">
          {deleting ? "ลบแล้วกู้คืนไม่ได้" : "อนุมัติให้ลบ"}
        </h2>
        <p className="mt-2">
          {deleting ? "กำลังจะลบ" : "ให้ผู้ดูแลระบบหลักลบ"} <b>{item.name}</b>{" "}
          {item.note}
        </p>
        {deleting ? (
          <div className="mt-3 flex">
            <Field
              label={`พิมพ์คำว่า ${confirmWord} เพื่อยืนยัน`}
              hint="ระบบจะบันทึกชื่อคุณและเวลาที่ลบ"
              value={typed}
              autoComplete="off"
              autoFocus
              disabled={busy}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        ) : (
          <p className="mt-3">
            อนุมัติแล้วถอนไม่ได้ ข้อมูลยังไม่หายจนกว่าผู้ดูแลระบบหลักจะกดลบ ซึ่งกู้คืนไม่ได้
          </p>
        )}
        <div role="alert" className="mt-2 flex empty:hidden">
          {problem && <ErrorText>{problem}</ErrorText>}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={busy}
            className={plainButton}
            onClick={onClose}
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={busy || (deleting && typed.trim() !== confirmWord)}
            className={outlineButton}
          >
            {busy ? "กำลังทำ…" : deleting ? "ลบข้อมูล" : "อนุมัติ"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function DeletionBoard({
  duty,
  items,
  records,
}: {
  duty: DeletionDuty;
  items: DeletionItem[];
  records: DeletionRecord[];
}) {
  const [chosen, setChosen] = useState<DeletionItem>();
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <>
      {items.length === 0 ? (
        <p className="mt-5 max-w-3xl p-7 surface-paper">ไม่มีข้อมูลที่ต้องลบแล้ว</p>
      ) : (
        <div className="mt-5 px-4 py-3 surface-paper">
          <table className="w-full max-sm:block">
            <thead className="text-left max-sm:sr-only">
              <tr className="*:border-b-2 *:border-ink *:py-3 *:pr-3 *:font-bold *:first:pl-3">
                <th scope="col">ข้อมูล</th>
                <th scope="col">ถึงกำหนดลบ</th>
                <th scope="col">การอนุมัติ</th>
                <td />
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {items.map((item) => (
                <Row
                  key={`${item.kind}-${item.ref}`}
                  item={item}
                  duty={duty}
                  busy={Boolean(chosen)}
                  onPress={() => setChosen(item)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-7 grid items-start gap-x-12 gap-y-6 md:grid-cols-2">
        <section className="px-6 py-6 surface-paper-blush">
          <h2 className="text-[21px] leading-8 font-bold">ลบแล้วกู้คืนไม่ได้</h2>
          <p className="mt-1">
            {duty === "admin"
              ? `ก่อนลบ ระบบจะให้พิมพ์คำว่า ${confirmWord} เพื่อยืนยันอีกครั้ง ผลสรุปรวมยังเก็บไว้`
              : "คุณเป็นคนอนุมัติ ส่วนผู้ดูแลระบบหลักเป็นคนกดลบ ผลสรุปรวมยังเก็บไว้"}
          </p>
        </section>
        <section className="px-6 py-6 surface-paper">
          <h2
            ref={heading}
            tabIndex={-1}
            className="text-[21px] leading-8 font-bold outline-none"
          >
            ประวัติการลบ
          </h2>
          {records.length === 0 ? (
            <p className="mt-1">ยังไม่มีการลบ</p>
          ) : (
            <ul
              tabIndex={0}
              aria-label="ประวัติการลบ"
              className="mt-2 flex max-h-72 flex-col gap-2 overflow-y-auto wrap-anywhere outline-navy focus-visible:outline-2"
            >
              {records.map(({ id, what, approver, deleter, at }) => (
                <li key={id}>
                  <span className="block font-bold">{what}</span>
                  <span className="block text-sm leading-[22px]">
                    {deleter} ลบ {at} อนุมัติโดย {approver}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {chosen && (
        <Confirm
          item={chosen}
          duty={duty}
          onClose={() => {
            setChosen(undefined);
            // The button that opened this may be gone or switched off by now.
            heading.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
