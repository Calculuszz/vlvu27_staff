"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import { ErrorText, mainButton, Picker, plainButton } from "@/components/ui";
import {
  nameOf,
  type OpenPerson,
  type Pair,
  type PairRole,
  pairWarnings,
  roleNames,
} from "@/lib/pairs/pairs";
import { changePair, endPair, type PairImpact } from "./actions";

const count = (number: number, before: string, unit: string) =>
  number > 0 ? `${before} ${number.toLocaleString("th")} ${unit}` : [];

/** "คุยกันแล้ว 48 ข้อความ และมี 25 คะแนน" */
function impactText({ messages, letters, missions, points }: PairImpact) {
  const parts = [
    count(messages, "คุยกันแล้ว", "ข้อความ"),
    count(letters, "ส่งจดหมายแล้ว", "ฉบับ"),
    count(missions, "ทำภารกิจสำเร็จ", "ภารกิจ"),
    count(points, "มี", "คะแนน"),
  ].flat();
  if (parts.length === 0) return "ยังไม่มีข้อความหรือคะแนนด้วยกัน";
  const last = parts.pop()!;
  return parts.length > 0 ? `${parts.join(" ")} และ${last}` : last;
}

/** Gives one of the two someone new, or only ends the pair. */
export function ChangeDialog({
  pair,
  impact,
  people,
  pairs,
  onClose,
}: {
  pair: Pair;
  impact: PairImpact;
  people: OpenPerson[];
  pairs: Pair[];
  /** With what was done, or nothing when it was closed. */
  onClose: (done?: string) => void;
}) {
  const [role, setRole] = useState<PairRole>(
    pair.buddy.active || !pair.budder.active ? "buddy" : "budder",
  );
  const [newId, setNewId] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, startWork] = useTransition();

  const newRole = role === "buddy" ? "budder" : "buddy";
  const stays = pair[role];
  const leaves = pair[newRole];
  const choices = stays.active
    ? people.filter(({ id, open }) => id !== stays.id && open.includes(newRole))
    : [];
  const joins = choices.find(({ id }) => id === newId);
  const warnings = joins
    ? pairWarnings(
        role === "buddy" ? stays : joins,
        role === "buddy" ? joins : stays,
        pairs,
      )
    : [];
  const freed = (joins ? [leaves] : [stays, leaves])
    .filter(({ active }) => active)
    .map(nameOf);

  function save() {
    setProblem(undefined);
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = joins
          ? await changePair({
              pair_id: pair.id,
              stays: stays.id,
              joins: joins.id,
            })
          : await endPair(pair.id);
      } catch {
        refused = "เชื่อมต่อไม่ได้ ไม่แน่ใจว่าเปลี่ยนแล้วหรือยัง ปิดหน้าต่างนี้แล้วโหลดหน้าใหม่เพื่อดู";
      }
      startWork(() => {
        if (refused) return setProblem(refused);
        onClose(
          joins
            ? `เปลี่ยนคู่แล้ว ตอนนี้ ${nameOf(stays)} คู่กับ ${joins.name}`
            : `${nameOf(stays)} กับ ${nameOf(leaves)} ไม่ได้เป็นคู่กันแล้ว`,
        );
      });
    });
  }

  return (
    <Dialog
      title={`เปลี่ยนคู่ของ${nameOf(stays)}ไหม`}
      busy={busy}
      roomy
      onClose={() => onClose()}
      onSubmit={save}
    >
      <p className="mt-3 wrap-anywhere">
        {nameOf(pair.buddy)}กับ{nameOf(pair.budder)}
        {impactText(impact)} ถ้าเปลี่ยนคู่
      </p>
      <ul className="mt-3 list-disc pl-[22px] leading-[29px] wrap-anywhere">
        <li>แชทเดิมปิด แต่ทั้งสองคนยังอ่านได้</li>
        <li>คะแนนเดิมอยู่กับแต่ละคน</li>
        {freed.length > 0 && <li>{freed.join("กับ")}จะกลับไปอยู่ในรายชื่อที่ยังไม่มีคู่</li>}
      </ul>
      <fieldset
        disabled={busy}
        className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2"
      >
        {pair.buddy.active && pair.budder.active && (
          <Picker
            label="คนที่อยู่ต่อ"
            value={role}
            options={(["buddy", "budder"] as const).map((value) => ({
              value,
              name: `${nameOf(pair[value])} (${roleNames[value]})`,
            }))}
            onChange={(value) => {
              setRole(value as PairRole);
              setNewId("");
            }}
          />
        )}
        {stays.active && (
          <Picker
            label={`${roleNames[newRole]} คนใหม่`}
            value={newId}
            options={[
              { value: "", name: "ยังไม่เลือก" },
              ...choices.map(({ id, name, department }) => ({
                value: id,
                name: [name, department].filter(Boolean).join(" · "),
              })),
            ]}
            onChange={setNewId}
          />
        )}
      </fieldset>
      <div aria-live="polite">
        {warnings.map((warning) => (
          <p key={warning} className="mt-2 font-bold text-danger">
            {warning} แต่ยังจับคู่ได้
          </p>
        ))}
      </div>
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          className={plainButton}
          onClick={() => onClose()}
        >
          ไม่เปลี่ยน
        </button>
        <button type="submit" disabled={busy} className={mainButton}>
          {busy ? "กำลังเปลี่ยน…" : "เปลี่ยนคู่"}
        </button>
      </div>
    </Dialog>
  );
}
