"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { ErrorText, mainButton, plainButton } from "@/components/ui";
import type { readPairFile, WrongPair } from "@/lib/pairs/import";
import { nameOf } from "@/lib/pairs/pairs";
import { FileButton } from "../staff/file-button";
import { importPairs } from "./actions";

/** A file that was read, but not imported yet. */
export type ReviewedPairs = { name: string } & Awaited<
  ReturnType<typeof readPairFile>
>;

const cell = "sm:border-b sm:border-line sm:py-[9px] sm:pl-4";

function Problems({ wrong }: { wrong: WrongPair[] }) {
  return (
    <div className="mt-3 px-4 pt-2.5 pb-3 surface-paper sm:-mx-2.5 sm:px-[15px]">
      <table className="w-full max-sm:block" aria-label="แถวที่ต้องแก้">
        <thead className="text-left max-sm:sr-only">
          <tr className="*:border-b-2 *:border-ink *:pt-4 *:pb-2 *:pl-4 *:font-bold">
            <th scope="col" className="sm:w-[95px]">
              แถว
            </th>
            <th scope="col" className="font-head font-normal! sm:w-[210px]">
              Buddy
            </th>
            <th scope="col" className="font-head font-normal! sm:w-[210px]">
              Budder
            </th>
            <th scope="col">ปัญหา</th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {wrong.map(({ number, written, problems }) => (
            <tr
              key={number}
              className="max-sm:block max-sm:border-b max-sm:border-line max-sm:py-3 max-sm:last:border-0 sm:last:*:border-0"
            >
              <th scope="row" className={`${cell} text-left font-bold`}>
                <span className="sm:hidden">แถว </span>
                {number}
              </th>
              {(["buddy", "budder"] as const).map((role) => {
                // A name that was found is right, even when the pair is not.
                const bad =
                  !written[role] ||
                  problems.some(
                    (problem) =>
                      problem.role === role &&
                      !problem.message.startsWith(written[role]),
                  );
                return (
                  <td
                    key={role}
                    className={`${cell} wrap-anywhere max-sm:block ${bad ? "font-bold text-danger" : ""}`}
                  >
                    {written[role] || "ว่าง"}
                  </td>
                );
              })}
              <td className={`${cell} font-bold text-danger max-sm:block`}>
                {problems.map(({ role, message }) => (
                  <span key={role + message} className="block wrap-anywhere">
                    {message}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PairReview({
  file,
  reading,
  problem: readingProblem,
  onChoose,
  onClose,
}: {
  file: ReviewedPairs;
  reading: boolean;
  problem?: string;
  onChoose: (file: File) => void;
  /** With what was done, or nothing when it was cancelled. */
  onClose: (done?: string) => void;
}) {
  const [refused, setRefused] = useState<string>();
  const [importing, startImport] = useTransition();
  const { name, rows, wrong, same } = file;
  const problem = refused ?? readingProblem;
  const warned = rows.filter(({ warnings }) => warnings.length > 0);

  function run() {
    setRefused(undefined);
    startImport(async () => {
      let result: string | undefined;
      try {
        result = await importPairs(
          rows.map(({ buddy, budder }) => ({
            buddy: buddy.id,
            budder: budder.id,
          })),
        );
      } catch {
        result =
          "เชื่อมต่อไม่ได้ ไม่แน่ใจว่านำเข้าแล้วหรือยัง ต่อเน็ตแล้วอัปโหลดไฟล์เดิมอีกครั้งได้ ไม่เกิดคู่ซ้ำ";
      }
      startImport(() => {
        if (result) setRefused(result);
        else onClose(`นำเข้าแล้ว ${rows.length} คู่`);
      });
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <header className="min-w-0">
          <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
            ตรวจไฟล์ก่อนนำเข้า
          </h1>
          <p className="wrap-anywhere">
            {name} อ่านได้ {rows.length + wrong.length + same} คู่{" "}
            {wrong.length > 0 ? `มี ${wrong.length} คู่ที่ต้องแก้` : "ไม่มีคู่ที่ต้องแก้"}
            {same > 0 && ` มีในเว็บแล้ว ${same} คู่`}
          </p>
        </header>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={importing}
            className={plainButton}
            onClick={() => onClose()}
          >
            ยกเลิก
          </button>
          <FileButton
            className={plainButton}
            disabled={importing || reading}
            onChoose={(chosen) => {
              setRefused(undefined);
              onChoose(chosen);
            }}
          >
            {reading ? "กำลังอ่านไฟล์…" : "อัปโหลดไฟล์ใหม่"}
          </FileButton>
          {rows.length > 0 && (
            <button
              type="button"
              disabled={importing || reading}
              className={mainButton}
              onClick={run}
            >
              {importing
                ? "กำลังนำเข้า…"
                : `นำเข้า ${rows.length} คู่${wrong.length > 0 ? "ที่ถูก" : ""}`}
            </button>
          )}
        </div>
      </div>
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      {wrong.length > 0 && (
        <>
          <div className="mt-[23px] flex min-h-[86px] gap-3 surface-outline bg-danger-soft px-[13px] py-3 [border-image-source:url(/textures/outline-error.png)]!">
            <Image
              src="/icons/warning.svg"
              alt=""
              width={24}
              height={24}
              className="shrink-0 self-start"
            />
            <div>
              <p className="leading-6 font-bold text-danger">ยังไม่ได้นำเข้า</p>
              <p className="text-[15px] leading-[25px]">
                แก้ในไฟล์แล้วอัปโหลดใหม่
                {rows.length > 0 && " หรือนำเข้าเฉพาะคู่ที่ถูกก่อนได้"}
              </p>
            </div>
          </div>
          <Problems wrong={wrong} />
        </>
      )}
      {rows.length === 0 && wrong.length === 0 && (
        <p className="mt-4 max-w-3xl px-6 py-5 surface-paper">
          ทุกคู่ในไฟล์นี้มีในเว็บแล้ว ไม่มีอะไรต้องนำเข้า
        </p>
      )}
      <div className="mt-4 flex max-w-3xl flex-col gap-2">
        {[
          { title: "คู่ที่ควรดูอีกครั้ง แต่นำเข้าได้", list: warned },
          { title: "คู่ที่จะนำเข้า", list: rows },
        ].map(
          ({ title, list }) =>
            list.length > 0 && (
              <details key={title} className="px-6 py-4 surface-paper">
                <summary className="min-h-11 cursor-pointer content-center text-lg font-bold">
                  {title} {list.length} คู่
                </summary>
                <ul className="max-h-96 overflow-y-auto">
                  {list.map(({ number, buddy, budder, warnings }) => (
                    <li
                      key={number}
                      className="border-t border-line py-2 leading-6 wrap-anywhere"
                    >
                      แถว {number} <b>{nameOf(buddy)}</b> เป็น Buddy{" "}
                      <b>{nameOf(budder)}</b> เป็น Budder{" "}
                      {list === warned && warnings.join(" และ")}
                    </li>
                  ))}
                </ul>
              </details>
            ),
        )}
      </div>
    </>
  );
}
