"use client";

import { useRef, useState, useTransition } from "react";
import {
  reasons,
  type ReportedThanks,
  type ThanksReview,
} from "@/lib/thanks/schema";
import { quietButton } from "../../ui";
import { Attached } from "../../thanks/attached";
import { ErrorText, plainButton, Tag } from "../surveys/ui";
import { reviewThanks } from "./actions";

const cell = "sm:border-b sm:border-line sm:p-3 sm:align-top";

function Row({
  item,
  busy,
  onDecide,
}: {
  item: ReportedThanks;
  busy: boolean;
  onDecide: (decision: ThanksReview["decision"]) => void;
}) {
  const clear = item.withdrawn ? "ไม่พบปัญหา ลบเลย" : "ไม่พบปัญหา";
  return (
    <tr className="max-sm:flex max-sm:flex-col max-sm:gap-1 max-sm:border-b max-sm:border-line max-sm:py-4 max-sm:last:border-0 sm:last:*:border-0">
      <th
        scope="row"
        className={`${cell} text-left font-bold wrap-anywhere whitespace-pre-line`}
      >
        {item.message && <p>“{item.message}”</p>}
        <Attached {...item} />
        {item.withdrawn && (
          <p className="text-sm leading-[22px] font-medium">
            ผู้ส่งดึงกลับแล้ว คนรับไม่เห็นข้อความนี้ เก็บไว้ให้ตรวจเท่านั้น
          </p>
        )}
      </th>
      <td className={cell}>
        <span className="sm:hidden">เหตุผล </span>
        {reasons.find(({ id }) => id === item.reason)?.label}
      </td>
      <td className={cell}>
        <div className="flex flex-wrap items-center gap-1 sm:-my-1">
          {item.status === "waiting" && (
            <>
              <button
                type="button"
                disabled={busy}
                className={plainButton}
                onClick={() => onDecide("hidden")}
              >
                ซ่อน
              </button>
              <button
                type="button"
                disabled={busy}
                className={quietButton}
                onClick={() => onDecide("cleared")}
              >
                {clear}
              </button>
            </>
          )}
          {item.status === "hidden" && (
            <>
              <Tag tone="busy">ซ่อนแล้ว</Tag>
              <button
                type="button"
                disabled={busy}
                className={quietButton}
                onClick={() => onDecide("cleared")}
              >
                {item.withdrawn ? clear : "เลิกซ่อน"}
              </button>
            </>
          )}
          {item.status === "cleared" && (
            <>
              <Tag tone="ok">ไม่พบปัญหา</Tag>
              <button
                type="button"
                disabled={busy}
                className={quietButton}
                onClick={() => onDecide("hidden")}
              >
                ซ่อน
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

export function ThanksBoard({ items }: { items: ReportedThanks[] }) {
  const [note, setNote] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [busy, startSaving] = useTransition();
  const board = useRef<HTMLDivElement>(null);

  function decide(
    { id, withdrawn }: ReportedThanks,
    decision: ThanksReview["decision"],
  ) {
    setNote(undefined);
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await reviewThanks({ id, decision });
      } catch {
        refused = "เน็ตหลุดระหว่างบันทึก ลองอีกครั้ง";
      }
      startSaving(() => {
        setProblem(refused);
        if (refused) return;
        setNote(
          decision === "hidden"
            ? "ซ่อนแล้ว คนรับจะไม่เห็นข้อความนี้อีก"
            : withdrawn
              ? "ลบข้อความที่ผู้ส่งดึงกลับแล้ว"
              : "บันทึกแล้ว คนรับกลับมาเห็นข้อความนี้",
        );
        // The button that was pressed is gone by now.
        board.current?.focus({ preventScroll: true });
      });
    });
  }

  if (items.length === 0) {
    return (
      <div className="p-7 surface-paper">
        <h2 className="text-[21px] leading-8 font-bold">ยังไม่มีข้อความถูกรายงาน</h2>
        <p>ถ้ามีคนกดรายงาน ข้อความจะขึ้นที่นี่ ไม่ต้องทำอะไรตอนนี้</p>
      </div>
    );
  }
  return (
    <div
      ref={board}
      tabIndex={-1}
      aria-label="ข้อความที่ถูกรายงาน"
      role="group"
      className="min-w-0 outline-none"
    >
      <div className="px-4 py-3 surface-paper max-sm:px-6">
        <table className="w-full max-sm:block">
          <thead className="text-left max-sm:sr-only">
            <tr className="*:border-b-2 *:border-ink *:p-3 *:font-bold">
              <th scope="col">ข้อความ</th>
              <th scope="col" className="w-[23%]">
                เหตุผล
              </th>
              <th scope="col" className="w-[250px]">
                <span className="sr-only">การตรวจ</span>
              </th>
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                busy={busy}
                onDecide={(decision) => decide(item, decision)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <p role="status" className="mt-2 px-2 font-bold empty:hidden">
        {note}
      </p>
      <div role="alert" className="mt-2 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
    </div>
  );
}
