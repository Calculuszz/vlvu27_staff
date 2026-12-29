"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import {
  ErrorText,
  Field,
  mainButton,
  plainButton,
  quietButton,
} from "@/components/ui";
import type { RoleHolder } from "@/lib/staff/admin";
import { findPeople } from "@/lib/thanks/match";
import { setAdmin } from "./actions";

const MAX_SHOWN = 6;

function ChoosePerson({
  people,
  onChoose,
}: {
  people: RoleHolder[];
  onChoose: (person: RoleHolder) => void;
}) {
  const [query, setQuery] = useState("");
  const found = findPeople(people, query);
  return (
    <>
      <div className="mt-2">
        <Field
          label="ใคร"
          placeholder="พิมพ์ชื่อเล่นหรือฝ่าย"
          autoComplete="off"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <p role="status" className="mt-2 text-sm leading-[22px]">
        {query.trim() &&
          (found.length === 0
            ? "ไม่มีชื่อนี้ในรายชื่อที่เข้าเว็บได้ หรือเป็นผู้ดูแลอยู่แล้ว"
            : found.length > MAX_SHOWN
              ? `เจอ ${found.length} คน พิมพ์เพิ่มเพื่อให้เหลือน้อยลง`
              : `เจอ ${found.length} คน`)}
      </p>
      <ul>
        {found.slice(0, MAX_SHOWN).map((person) => (
          <li key={person.id} className="border-b border-line last:border-0">
            <button
              type="button"
              className="min-h-12 w-full rounded-control py-2 text-left leading-6"
              onClick={() => onChoose(person)}
            >
              <span className="block font-bold">{person.name}</span>
              <span className="block text-sm wrap-anywhere">
                {[person.department && `ฝ่าย ${person.department}`, person.login]
                  .filter(Boolean)
                  .join(" ")}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Finds someone to make an admin, or takes the role from the given admin. */
function EditAdmin({
  admin,
  people,
  onClose,
}: {
  admin?: RoleHolder;
  people: RoleHolder[];
  onClose: () => void;
}) {
  const [person, setPerson] = useState(admin);
  const [problem, setProblem] = useState<string>();
  const [busy, startSaving] = useTransition();

  function save() {
    if (!person) return;
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await setAdmin(person.id, !admin);
      } catch {
        refused = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
      }
      startSaving(() => {
        if (refused) setProblem(refused);
        else onClose();
      });
    });
  }

  return (
    <Dialog
      title={admin ? "ถอนสิทธิ์ผู้ดูแล" : "เพิ่มผู้ดูแล"}
      busy={busy}
      onClose={onClose}
      onSubmit={save}
    >
      {person ? (
        <>
          <p className="wrap-anywhere">
            <b>{person.name}</b>{" "}
            {person.department && `ฝ่าย ${person.department}`} ({person.login})
          </p>
          <p className="mt-3 surface-outline bg-danger-soft px-3 py-2">
            {admin
              ? "คนนี้จะเปิดหน้าผู้ดูแลไม่ได้อีก แต่ยังใช้เว็บแบบ Staff ได้เหมือนเดิม"
              : "ผู้ดูแลเห็นข้อมูลของทั้ง Buddy–Budder และ Mental Health และให้หรือถอนสิทธิ์ใครก็ได้ รวมถึงของคุณ"}
          </p>
          {!admin && !person.signed_in && (
            <p className="mt-3 text-sm leading-[22px]">
              คนนี้ยังไม่เคยเข้าเว็บ สิทธิ์จะเริ่มใช้ได้เมื่อเข้าสู่ระบบครั้งแรก
            </p>
          )}
          <div role="alert" className="mt-3 empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
        </>
      ) : (
        <ChoosePerson people={people} onChoose={setPerson} />
      )}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          className={plainButton}
          onClick={onClose}
        >
          ยกเลิก
        </button>
        {person && (
          <button type="submit" disabled={busy} className={mainButton}>
            {busy ? "กำลังบันทึก…" : admin ? "ถอนสิทธิ์" : "ให้สิทธิ์"}
          </button>
        )}
      </div>
    </Dialog>
  );
}

const cell = "sm:border-b sm:border-line sm:py-2.5 sm:pr-3 sm:first:pl-4";

export function RolesBoard({
  header,
  people,
}: {
  header: React.ReactNode;
  people: RoleHolder[];
}) {
  /** "new" looks for someone who is not an admin yet. */
  const [editing, setEditing] = useState<RoleHolder | "new">();
  const table = useRef<HTMLTableElement>(null);
  const admins = people.filter(({ roles }) => roles.includes("admin"));
  const others = people.filter((person) => !admins.includes(person));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        {header}
        <button
          type="button"
          className={mainButton}
          onClick={() => setEditing("new")}
        >
          <Image src="/icons/plus.svg" alt="" width={24} height={24} />
          เพิ่มผู้ดูแล
        </button>
      </div>
      <div className="mt-3 px-4 pt-2 pb-3 surface-paper sm:-mx-2.5 sm:px-[15px]">
        <table
          ref={table}
          tabIndex={-1}
          aria-label="ผู้ดูแล"
          className="w-full outline-none max-sm:block sm:table-fixed"
        >
          <thead className="text-left max-sm:sr-only">
            <tr className="*:border-b-2 *:border-ink *:pt-[11px] *:pr-3 *:pb-2.5 *:font-bold *:first:pl-4">
              <th scope="col" className="sm:w-[245px]">
                ชื่อ
              </th>
              <th scope="col" className="sm:w-[267px]">
                ฝ่าย
              </th>
              <th scope="col">รหัสหรืออีเมล</th>
              <td className="sm:w-[129px]" />
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {admins.map((person) => (
              <tr
                key={person.id}
                className="max-sm:flex max-sm:flex-col max-sm:items-start max-sm:border-b max-sm:border-line max-sm:py-3 max-sm:last:border-0 sm:last:*:border-0"
              >
                <th scope="row" className={`${cell} text-left font-bold`}>
                  {person.name}
                  {!person.signed_in && (
                    <span className="block text-sm leading-[22px] font-medium">
                      ยังไม่เคยเข้าเว็บ
                    </span>
                  )}
                </th>
                <td className={cell}>{person.department}</td>
                <td className={`${cell} wrap-anywhere`}>{person.login}</td>
                <td className="sm:border-b sm:border-line">
                  <button
                    type="button"
                    className={`${quietButton} max-sm:-ml-3`}
                    aria-label={`ถอนสิทธิ์ ${person.name}`}
                    onClick={() => setEditing(person)}
                  >
                    ถอนสิทธิ์
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="mt-3 max-w-[467px] -rotate-[0.6deg] px-8 pt-[33px] pb-[30px] surface-paper">
        <h2 className="text-[21px] leading-8 font-bold">
          รายชื่อ <span className="font-head font-normal">Staff</span> ที่เข้าเว็บได้
        </h2>
        <p className="mt-3">{people.length} คน อัปเดตจากไฟล์ของ HR</p>
        <Link href="/buddy/admin/staff" className={`${plainButton} mt-2.5`}>
          <Image src="/icons/upload.svg" alt="" width={24} height={24} />
          อัปเดตรายชื่อ
        </Link>
      </section>
      {editing && (
        <EditAdmin
          admin={editing === "new" ? undefined : editing}
          people={others}
          onClose={() => {
            setEditing(undefined);
            // The row that opened this may be gone by now.
            table.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}
