"use client";

import { useRef, useState, useTransition } from "react";
import {
  ErrorText,
  Field,
  plainButton,
  quietButton,
  Tag,
} from "@/components/ui";
import { readPairFile } from "@/lib/pairs/import";
import { nameOf, openPeople, type Pair } from "@/lib/pairs/pairs";
import type { StaffPerson } from "@/lib/staff/admin";
import { FileProblem } from "@/lib/staff/import";
import { findPeople } from "@/lib/thanks/match";
import { FileButton } from "../staff/file-button";
import { getPairImpact, type PairImpact } from "./actions";
import { ChangeDialog } from "./change-dialog";
import { columns, PairsHeader, PairTable } from "./layout-parts";
import { OpenPeople } from "./open-people";
import { PairReview, type ReviewedPairs } from "./review";

/** With more pairs than this it takes a search to find one. */
const few = 8;
const hasLeft = ({ buddy, budder }: Pair) => !buddy.active || !budder.active;

function Status({ pair }: { pair: Pair }) {
  const both = [pair.buddy, pair.budder];
  const say = (some: StaffPerson[]) =>
    some.length === 2 ? "ทั้งคู่" : nameOf(some[0]!);
  const left = both.filter(({ active }) => !active);
  if (left.length > 0) return <Tag tone="danger">{say(left)}ออกแล้ว</Tag>;
  const waiting = both.filter(({ signed_in }) => !signed_in);
  if (waiting.length > 0) return <Tag tone="busy">รอ{say(waiting)}เข้าเว็บ</Tag>;
  return <Tag tone="ok">ใช้งานแล้วทั้งคู่</Tag>;
}

const cell =
  "sm:border-b sm:border-line sm:pt-[11px] sm:pb-2 sm:pl-4 sm:align-top";

export function PairBoard({
  pairs,
  people,
}: {
  pairs: Pair[];
  people: StaffPerson[];
}) {
  const [query, setQuery] = useState("");
  const [file, setFile] = useState<ReviewedPairs>();
  const [changing, setChanging] = useState<{
    pair: Pair;
    impact: PairImpact;
  }>();
  const [opening, setOpening] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState<string>();
  const [reading, startReading] = useTransition();
  const [, startOpening] = useTransition();
  const table = useRef<HTMLTableElement>(null);

  const open = openPeople(people, pairs);
  const partly = open.some((person) => person.open.length === 1);
  const left = pairs.filter(hasLeft).length;

  function clear() {
    setProblem(undefined);
    setDone(undefined);
  }

  function finish(message?: string) {
    setChanging(undefined);
    setDone(message);
    table.current?.focus({ preventScroll: true });
  }

  function read(chosen: File) {
    clear();
    startReading(async () => {
      try {
        const read = await readPairFile(chosen, people, pairs);
        startReading(() => setFile({ name: chosen.name, ...read }));
      } catch (error) {
        startReading(() =>
          setProblem(
            error instanceof FileProblem
              ? error.message
              : "อ่านไฟล์นี้ไม่ได้ ลองเลือกไฟล์อีกครั้ง",
          ),
        );
      }
    });
  }

  /** The dialog only opens once it can say what the change does. */
  function change(pair: Pair) {
    clear();
    setOpening(pair.id);
    startOpening(async () => {
      let impact: Awaited<ReturnType<typeof getPairImpact>>;
      try {
        impact = await getPairImpact(pair.id);
      } catch {
        impact = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
      }
      startOpening(() => {
        setOpening(undefined);
        if (typeof impact === "string") setProblem(impact);
        else setChanging({ pair, impact });
      });
    });
  }

  if (file) {
    return (
      <PairReview
        file={file}
        reading={reading}
        problem={problem}
        onChoose={read}
        onClose={(message) => {
          setFile(undefined);
          setProblem(undefined);
          setDone(message);
        }}
      />
    );
  }

  const numbered = pairs.map((pair, index) => ({ pair, number: index + 1 }));
  const wanted = query.trim();
  const shown = wanted
    ? numbered.filter(({ pair: { buddy, budder } }) =>
        [buddy, budder].some(
          (person) =>
            person.full_name.toLowerCase().includes(wanted.toLowerCase()) ||
            findPeople(
              [{ name: nameOf(person), department: person.department }],
              wanted,
            ).length > 0,
        ),
      )
    : numbered;

  return (
    <>
      <PairsHeader
        summary={[
          `จับคู่แล้ว ${pairs.length} คู่`,
          open.length > 0
            ? `เหลืออีก ${open.length} คนที่ยัง${partly ? "มีคู่ไม่ครบ" : "ไม่มีคู่"}`
            : people.length > 0 && "ทุกคนมีคู่ครบแล้ว",
          left > 0 && `มี ${left} คู่ที่มีคนออกแล้ว`,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <FileButton className={plainButton} disabled={reading} onChoose={read}>
          {reading ? "กำลังอ่านไฟล์…" : "นำเข้า CSV หรือ Excel"}
        </FileButton>
      </PairsHeader>
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div
        role="status"
        className="mt-3 rounded-control bg-ok-soft px-4 py-3 font-bold text-ok empty:hidden"
      >
        {done}
      </div>
      <div className={`mt-[13px] ${columns}`}>
        <div className="min-w-0">
          {pairs.length > few && (
            <div className="mb-3">
              <div className="flex max-w-md">
                <Field
                  label="ค้นหาคู่"
                  placeholder="ชื่อหรือฝ่าย"
                  autoComplete="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <p role="status" className="mt-1 text-sm leading-[22px]">
                {wanted && `เจอ ${shown.length} คู่`}
              </p>
            </div>
          )}
          {pairs.length === 0 ? (
            <p className="px-7 py-6 surface-paper sm:-mx-2.5">
              ยังไม่มีคู่ เลือก 2 คนจากรายชื่อที่ยังไม่มีคู่ หรือนำเข้าไฟล์ที่มีหัวคอลัมน์ Buddy และ
              Budder
            </p>
          ) : (
            <PairTable ref={table}>
              {shown.map(({ pair, number }) => (
                <tr
                  key={pair.id}
                  className="max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-4 max-sm:border-b max-sm:border-line max-sm:py-2 max-sm:last:border-0 sm:last:*:border-0"
                >
                  <th
                    scope="row"
                    className={`${cell} text-left leading-[26.5px] font-bold max-sm:w-full`}
                  >
                    <span className="sm:hidden">คู่ </span>
                    {number}
                  </th>
                  {[pair.buddy, pair.budder].map((person, index) => (
                    <td
                      key={index}
                      className={`${cell} leading-[26.5px] wrap-anywhere max-sm:min-w-0 max-sm:flex-[1_1_40%]`}
                    >
                      <span className="sr-only sm:hidden">
                        {index === 0 ? "Buddy " : "Budder "}
                      </span>
                      {nameOf(person)}
                      <span className="block text-sm leading-[26.5px] text-ink-muted">
                        {person.department || "ยังไม่รู้ฝ่าย"}
                      </span>
                    </td>
                  ))}
                  <td className="max-sm:order-1 sm:border-b sm:border-line sm:py-[7px] sm:pl-3 sm:align-top">
                    <Status pair={pair} />
                  </td>
                  <td className="max-sm:order-1 max-sm:ml-auto sm:border-b sm:border-line sm:pl-2.5 sm:align-top">
                    <button
                      type="button"
                      disabled={opening !== undefined}
                      aria-label={`แก้คู่ของ ${nameOf(pair.buddy)} กับ ${nameOf(pair.budder)}`}
                      className={quietButton}
                      onClick={() => change(pair)}
                    >
                      {opening === pair.id ? "กำลังเปิด…" : "แก้คู่"}
                    </button>
                  </td>
                </tr>
              ))}
            </PairTable>
          )}
        </div>
        <OpenPeople people={open} pairs={pairs} onDone={finish} />
      </div>
      {changing && (
        <ChangeDialog
          {...changing}
          people={open}
          pairs={pairs}
          onClose={finish}
        />
      )}
    </>
  );
}
