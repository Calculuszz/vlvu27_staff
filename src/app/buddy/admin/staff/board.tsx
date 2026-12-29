"use client";

import { useRef, useState, useTransition } from "react";
import {
  ErrorText,
  Field,
  mainButton,
  plainButton,
  quietButton,
  Tag,
} from "@/components/ui";
import type { StaffPerson } from "@/lib/staff/admin";
import { FileProblem, readStaffFile } from "@/lib/staff/import";
import { findPeople } from "@/lib/thanks/match";
import { previewImport } from "./actions";
import { FileButton } from "./file-button";
import { PersonDialog } from "./person-dialog";
import { ImportReview, type Reviewed } from "./review";

/** Reads a file and finds out what importing it would do. */
async function review(
  file: File,
  people: StaffPerson[],
  departments: string[],
): Promise<Reviewed> {
  const { rows, wrong } = await readStaffFile(file, departments);
  const preview = await previewImport(rows.map(({ person }) => person));
  if (typeof preview === "string") throw new FileProblem(preview);

  const reviewed: Reviewed["rows"] = [];
  const seen = new Set<string>();
  rows.forEach((row, index) => {
    const { staff_id, status, student_id, email } = preview[index]!;
    if (staff_id) seen.add(staff_id);
    if (status === "invalid" || status === "clash") {
      wrong.push({
        number: row.number,
        written: row.person,
        problems: [
          {
            field: row.person.student_id ? "student_id" : "email",
            message:
              status === "clash"
                ? "รหัสนิสิตกับอีเมลนี้ตรงกับคนละคนในรายชื่อ"
                : "ข้อมูลไม่ถูกต้อง",
          },
        ],
      });
      return;
    }
    const before = people.find(({ id }) => id === staff_id);
    reviewed.push({ ...row, status, before, after: { student_id, email } });
  });
  wrong.sort((a, b) => a.number - b.number);
  // Someone in a row that has to be fixed is not missing from the file.
  const written = new Set(
    wrong.flatMap(({ written: { student_id, email } }) => [
      student_id.trim(),
      email.trim().toLowerCase(),
    ]),
  );
  return {
    name: file.name,
    rows: reviewed,
    wrong,
    missing: people.filter(
      ({ id, active, student_id, email }) =>
        active &&
        !seen.has(id) &&
        !(student_id && written.has(student_id)) &&
        !(email && written.has(email)),
    ),
  };
}

const cell = "sm:border-b sm:border-line sm:py-2.5 sm:pr-3 sm:first:pl-4";

export function StaffBoard({
  people,
  departments,
}: {
  people: StaffPerson[];
  departments: string[];
}) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<StaffPerson | "new">();
  const [file, setFile] = useState<Reviewed>();
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState<string>();
  const [reading, startReading] = useTransition();
  const table = useRef<HTMLTableElement>(null);

  function read(chosen: File) {
    setProblem(undefined);
    setDone(undefined);
    startReading(async () => {
      try {
        const reviewed = await review(chosen, people, departments);
        startReading(() => setFile(reviewed));
      } catch (error) {
        startReading(() =>
          setProblem(
            error instanceof FileProblem
              ? error.message
              : "เชื่อมต่อไม่ได้ ลองเลือกไฟล์อีกครั้ง",
          ),
        );
      }
    });
  }

  if (file) {
    return (
      <ImportReview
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

  const active = people.filter((person) => person.active).length;
  const waiting = people.filter(
    (person) => person.active && !person.signed_in,
  ).length;
  const named = people.map((person) => ({
    ...person,
    name: person.nickname || person.full_name || "ยังไม่มีชื่อ",
  }));
  const wanted = query.trim().toLowerCase();
  const shown = wanted
    ? [
        ...new Set([
          ...findPeople(named, query),
          ...named.filter(
            ({ student_id, email, full_name }) =>
              student_id.startsWith(wanted) ||
              email.startsWith(wanted) ||
              full_name.toLowerCase().includes(wanted),
          ),
        ]),
      ]
    : named;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <header>
          <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
            รายชื่อ <span className="font-head font-normal">Staff</span>
          </h1>
          <p>เข้าเว็บได้ {active} คน เฉพาะคนในรายชื่อนี้เท่านั้น</p>
        </header>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={plainButton}
            onClick={() => {
              setDone(undefined);
              setEditing("new");
            }}
          >
            เพิ่มทีละคน
          </button>
          <FileButton className={mainButton} disabled={reading} onChoose={read}>
            {reading ? "กำลังอ่านไฟล์…" : "นำเข้าไฟล์"}
          </FileButton>
        </div>
      </div>
      <p className="mt-1 text-sm leading-[22px]">
        ไฟล์ .xlsx หรือ .csv ที่มีหัวคอลัมน์รหัสนิสิตหรืออีเมล จะได้ตรวจก่อนนำเข้าจริงเสมอ
      </p>
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div
        role="status"
        className="mt-3 rounded-control bg-ok-soft px-4 py-3 font-bold text-ok empty:hidden"
      >
        {done}
      </div>
      {people.length === 0 ? (
        <p className="mt-5 max-w-3xl px-7 py-6 surface-paper">
          ยังไม่มีใครในรายชื่อ เริ่มจากนำเข้าไฟล์ของ HR
        </p>
      ) : (
        <>
          <div className="mt-4 flex max-w-md">
            <Field
              label="ค้นหา"
              placeholder="ชื่อ ฝ่าย รหัสนิสิต หรืออีเมล"
              autoComplete="off"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <p role="status" className="mt-1 text-sm leading-[22px]">
            {wanted
              ? `เจอ ${shown.length} คน`
              : waiting > 0 &&
                `ยังไม่เคยเข้าเว็บ ${waiting} คน เพื่อนจะยังส่งคำขอบคุณให้ไม่ได้จนกว่าจะเข้าครั้งแรก`}
          </p>
          <div className="mt-3 px-4 pt-2 pb-3 surface-paper sm:-mx-2.5 sm:px-[15px]">
            <table
              ref={table}
              tabIndex={-1}
              aria-label="รายชื่อ Staff"
              className="w-full outline-none max-sm:block"
            >
              <thead className="text-left max-sm:sr-only">
                <tr className="*:border-b-2 *:border-ink *:pt-[11px] *:pr-3 *:pb-2.5 *:font-bold *:first:pl-4">
                  <th scope="col" className="w-[27%]">
                    ชื่อเล่น
                  </th>
                  <th scope="col" className="w-[27%]">
                    ฝ่าย
                  </th>
                  <th scope="col">เข้าเว็บครั้งแรก</th>
                  <th scope="col">สถานะ</th>
                  <td className="w-[90px]" />
                </tr>
              </thead>
              <tbody className="max-sm:block">
                {shown.map((person) => (
                  <tr
                    key={person.id}
                    className="max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:gap-x-3 max-sm:border-b max-sm:border-line max-sm:py-2 max-sm:last:border-0 sm:last:*:border-0"
                  >
                    <th
                      scope="row"
                      className={`${cell} text-left font-bold max-sm:w-full`}
                    >
                      {person.name}
                      {!person.nickname && !person.full_name && (
                        <span className="block text-sm leading-[22px] font-medium wrap-anywhere">
                          {person.student_id || person.email}
                        </span>
                      )}
                    </th>
                    <td className={`${cell} max-sm:w-full`}>
                      {person.department || "ยังไม่รู้ฝ่าย"}
                    </td>
                    <td className={cell}>
                      {person.signed_in ? "เข้าแล้ว" : "ยังไม่เคยเข้า"}
                    </td>
                    <td className="sm:border-b sm:border-line sm:py-0.5">
                      <Tag tone={person.active ? "ok" : "danger"}>
                        {person.active ? "เข้าเว็บได้" : "ปิดอยู่"}
                      </Tag>
                    </td>
                    <td className="max-sm:ml-auto sm:border-b sm:border-line">
                      <button
                        type="button"
                        aria-label={`แก้ข้อมูล ${person.name}`}
                        className={quietButton}
                        onClick={() => {
                          setDone(undefined);
                          setEditing(person);
                        }}
                      >
                        แก้
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {editing && (
        <PersonDialog
          person={editing === "new" ? undefined : editing}
          departments={departments}
          onClose={(message) => {
            setEditing(undefined);
            setDone(message);
            table.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
