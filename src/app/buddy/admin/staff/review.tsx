"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { ErrorText, mainButton, plainButton } from "@/components/ui";
import type { StaffPerson } from "@/lib/staff/admin";
import type { RowProblem, StaffRow } from "@/lib/staff/import";
import { fieldNames, staffFields } from "@/lib/staff/schema";
import { importStaff } from "./actions";
import { FileButton } from "./file-button";

/** A file that was read and compared with the list, but not imported yet. */
export type Reviewed = {
  name: string;
  rows: (StaffRow & {
    status: "new" | "changed" | "same";
    /** Who the row is about, when they are on the list. */
    before?: StaffPerson;
    /** Their login after the import. The file cannot change it for everyone. */
    after: { student_id: string | null; email: string | null };
  })[];
  wrong: RowProblem[];
  /** People who can come in but are not in the file. */
  missing: StaffPerson[];
};

const nameOf = (person: StaffRow["person"]) =>
  person.nickname || person.full_name || person.student_id || person.email;

/** What the import changes. A blank cell changes nothing. */
function differences({ person, before, after }: Reviewed["rows"][number]) {
  const next = { ...person, ...after };
  return staffFields.flatMap((field) => {
    if (!before || !next[field] || next[field] === before[field]) return [];
    return `${fieldNames[field]} ${before[field] || "ว่าง"} เป็น ${next[field]}`;
  });
}

function Group({
  title,
  note,
  people,
}: {
  title: string;
  note?: string;
  people: { key: string | number; name: string; detail: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <details className="px-6 py-4 surface-paper">
      <summary className="min-h-11 cursor-pointer content-center text-lg font-bold">
        {title} {people.length} คน
      </summary>
      {note && <p className="mb-2">{note}</p>}
      <ul className="max-h-96 overflow-y-auto">
        {people.map(({ key, name, detail }) => (
          <li
            key={key}
            className="border-t border-line py-2 leading-6 wrap-anywhere"
          >
            <b>{name}</b> {detail}
          </li>
        ))}
      </ul>
    </details>
  );
}

const cell = "sm:border-b sm:border-line sm:py-2.5 sm:pr-3 sm:first:pl-4";

function Problems({ wrong }: { wrong: RowProblem[] }) {
  return (
    <div className="mt-[13px] px-4 pt-2 pb-3 surface-paper sm:-mx-2.5 sm:px-[15px]">
      <table className="w-full max-sm:block" aria-label="แถวที่ต้องแก้">
        <thead className="text-left max-sm:sr-only">
          <tr className="*:border-b-2 *:border-ink *:pt-[11px] *:pr-3 *:pb-2.5 *:font-bold *:first:pl-4">
            <th scope="col" className="sm:w-[111px]">
              แถว
            </th>
            <th scope="col" className="sm:w-[210px]">
              ชื่อ
            </th>
            <th scope="col" className="sm:w-[210px]">
              รหัสหรืออีเมล
            </th>
            <th scope="col">ปัญหา</th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {wrong.map(({ number, written, problems }) => {
            const bad = problems.map(({ field }) => field);
            const login = bad.includes("email")
              ? ("email" as const)
              : written.student_id || bad.includes("student_id")
                ? ("student_id" as const)
                : ("email" as const);
            return (
              <tr
                key={number}
                className="max-sm:block max-sm:border-b max-sm:border-line max-sm:py-3 max-sm:last:border-0 sm:last:*:border-0"
              >
                <th scope="row" className={`${cell} text-left font-bold`}>
                  <span className="sm:hidden">แถว </span>
                  {number}
                </th>
                <td className={`${cell} max-sm:block`}>
                  {written.nickname || written.full_name || "ไม่มีชื่อ"}
                </td>
                <td
                  className={`${cell} wrap-anywhere max-sm:block ${bad.includes(login) ? "font-bold text-danger" : ""}`}
                >
                  {written[login] || "ว่าง"}
                </td>
                <td className={`${cell} font-bold text-danger max-sm:block`}>
                  {problems.map(({ field, message }) => (
                    <span key={field + message} className="block">
                      {field === "student_id" || field === "email"
                        ? message
                        : `${fieldNames[field]} ${written[field]}: ${message}`}
                    </span>
                  ))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ImportReview({
  file,
  reading,
  problem: readingProblem,
  onChoose,
  onClose,
}: {
  file: Reviewed;
  reading: boolean;
  problem?: string;
  onChoose: (file: File) => void;
  /** With what was done, or nothing when it was cancelled. */
  onClose: (done?: string) => void;
}) {
  const [refused, setRefused] = useState<string>();
  const [importing, startImport] = useTransition();
  const { name, rows, wrong, missing } = file;
  const problem = refused ?? readingProblem;
  const useful = rows.filter(({ status }) => status !== "same");

  function run() {
    setRefused(undefined);
    startImport(async () => {
      let result: Awaited<ReturnType<typeof importStaff>>;
      try {
        result = await importStaff(rows.map(({ person }) => person));
      } catch {
        result =
          "เชื่อมต่อไม่ได้ ไม่แน่ใจว่านำเข้าแล้วหรือยัง ต่อเน็ตแล้วกดอีกครั้งได้ ไม่เกิดรายชื่อซ้ำ";
      }
      startImport(() => {
        if (typeof result === "string") setRefused(result);
        else {
          onClose(`นำเข้าแล้ว เพิ่ม ${result.added} คน อัปเดต ${result.changed} คน`);
        }
      });
    });
  }

  const listed = (status: Reviewed["rows"][number]["status"]) =>
    rows
      .filter((row) => row.status === status)
      .map((row) => ({
        key: row.number,
        name: nameOf(row.person),
        detail:
          status === "changed"
            ? differences(row).join(" และ ")
            : [
                row.person.department && `ฝ่าย ${row.person.department}`,
                row.person.student_id || row.person.email,
              ]
                .filter(Boolean)
                .join(" "),
      }));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <header className="min-w-0">
          <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
            ตรวจไฟล์ก่อนนำเข้า
          </h1>
          <p className="wrap-anywhere">
            {name} อ่านได้ {rows.length + wrong.length} คน{" "}
            {wrong.length > 0 ? `มี ${wrong.length} แถวที่ต้องแก้` : "ไม่มีแถวที่ต้องแก้"}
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
          {useful.length > 0 && (
            <button
              type="button"
              disabled={importing || reading}
              className={mainButton}
              onClick={run}
            >
              {importing
                ? "กำลังนำเข้า…"
                : `นำเข้า ${rows.length} คน${wrong.length > 0 ? "ที่ถูก" : ""}`}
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
                {useful.length > 0 && " หรือนำเข้าเฉพาะคนที่ถูกก่อนได้"}
              </p>
            </div>
          </div>
          <Problems wrong={wrong} />
        </>
      )}
      {useful.length === 0 && wrong.length === 0 && (
        <p className="mt-4 max-w-3xl px-6 py-5 surface-paper">
          ไฟล์นี้ตรงกับรายชื่อในเว็บอยู่แล้ว ไม่มีอะไรต้องนำเข้า
        </p>
      )}
      <div className="mt-4 flex max-w-3xl flex-col gap-2">
        <Group title="เพิ่มใหม่" people={listed("new")} />
        <Group
          title="ข้อมูลเปลี่ยน"
          note="ช่องที่ว่างในไฟล์จะคงข้อมูลเดิมไว้ รหัสและอีเมลของคนที่เข้าเว็บแล้วหรือเป็นผู้ดูแลจะไม่เปลี่ยน ต้องแก้ทีละคน"
          people={listed("changed")}
        />
        <Group title="เหมือนเดิม" people={listed("same")} />
        <Group
          title="อยู่ในเว็บแต่ไม่อยู่ในไฟล์"
          note="คนเหล่านี้ยังเข้าเว็บได้ตามเดิม ถ้าออกจาก Staff แล้วให้ปิดทีละคนที่หน้ารายชื่อ"
          people={missing.map((person) => ({
            key: person.id,
            name: nameOf(person),
            detail: person.department && `ฝ่าย ${person.department}`,
          }))}
        />
      </div>
    </>
  );
}
