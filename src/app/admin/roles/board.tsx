"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import {
  Chip,
  ErrorText,
  Field,
  mainButton,
  plainButton,
  quietButton,
} from "@/components/ui";
import type { RoleHolder } from "@/lib/staff/admin";
import { type Role, roles } from "@/lib/staff/schema";
import { findPeople } from "@/lib/thanks/match";
import { saveRoles } from "./actions";

const about: Record<Role, { name: string; sees: string }> = {
  buddy_admin: {
    name: "Buddy–Budder Admin",
    sees: "รายชื่อ Staff คู่ ภารกิจ ประกาศ และข้อความที่ถูกรายงาน",
  },
  care_admin: {
    name: "Mental Health Admin",
    sees: "แบบสอบถาม ผลสรุป และความเห็นนิรนาม",
  },
  system_admin: {
    name: "ผู้ดูแลระบบหลัก",
    sees: "สิทธิ์ผู้ใช้ และการลบข้อมูล",
  },
};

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
            ? "ไม่มีชื่อนี้ในรายชื่อที่เข้าเว็บได้"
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

/** Finds someone first when nobody was chosen from the table. */
function EditRoles({
  person: chosen,
  people,
  onClose,
}: {
  person?: RoleHolder;
  people: RoleHolder[];
  onClose: () => void;
}) {
  const [person, setPerson] = useState(chosen);
  const [wanted, setWanted] = useState<Role[]>(chosen?.roles ?? []);
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [busy, startSaving] = useTransition();

  const changes = roles
    .filter((role) => wanted.includes(role) !== person?.roles.includes(role))
    .map((role) => ({ role, granted: wanted.includes(role) }));
  const giving = changes.some(
    ({ role, granted }) => role === "system_admin" && granted,
  );

  function save() {
    if (!person || changes.length === 0) return;
    if (giving && !sure) return setSure(true);
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await saveRoles(person.id, changes);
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
      title={chosen ? "แก้สิทธิ์" : "เพิ่มผู้ดูแล"}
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
          <fieldset disabled={busy} className="mt-3">
            <legend className="sr-only">บทบาท</legend>
            <ul className="flex flex-col gap-2">
              {roles.map((role) => (
                <li key={role} className="flex flex-col items-start">
                  <Chip
                    type="checkbox"
                    checked={wanted.includes(role)}
                    aria-describedby={`sees-${role}`}
                    onChange={() => {
                      setSure(false);
                      setProblem(undefined);
                      setWanted((now) =>
                        now.includes(role)
                          ? now.filter((other) => other !== role)
                          : [...now, role],
                      );
                    }}
                  >
                    {about[role].name}
                  </Chip>
                  <p
                    id={`sees-${role}`}
                    className="pl-2 text-sm leading-[22px]"
                  >
                    เห็น{about[role].sees}
                  </p>
                </li>
              ))}
            </ul>
          </fieldset>
          {!person.signed_in && (
            <p className="mt-3 text-sm leading-[22px]">
              คนนี้ยังไม่เคยเข้าเว็บ สิทธิ์จะเริ่มใช้ได้เมื่อเข้าสู่ระบบครั้งแรก
            </p>
          )}
          <div role="alert" className="mt-3 flex flex-col gap-2 empty:hidden">
            {sure && (
              <p className="surface-outline bg-danger-soft px-3 py-2">
                <b>ผู้ดูแลระบบหลักให้และถอนสิทธิ์ใครก็ได้ รวมถึงของคุณ</b> กดยืนยันถ้าแน่ใจว่าเป็น{" "}
                {person.name} ({person.login})
              </p>
            )}
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
        </>
      ) : (
        <ChoosePerson
          people={people}
          onChoose={(found) => {
            setPerson(found);
            setWanted(found.roles);
          }}
        />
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
          <button
            type="submit"
            disabled={busy || changes.length === 0}
            className={mainButton}
          >
            {busy ? "กำลังบันทึก…" : sure ? "ยืนยันให้สิทธิ์" : "บันทึก"}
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
  /** "new" looks for someone who has no role yet. */
  const [editing, setEditing] = useState<RoleHolder | "new">();
  const table = useRef<HTMLTableElement>(null);
  const rows = people.flatMap((person) =>
    person.roles.map((role) => ({ person, role })),
  );
  rows.sort((a, b) => roles.indexOf(a.role) - roles.indexOf(b.role));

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
          aria-label="คนที่มีสิทธิ์ผู้ดูแล"
          className="w-full outline-none max-sm:block sm:table-fixed"
        >
          <thead className="text-left max-sm:sr-only">
            <tr className="*:border-b-2 *:border-ink *:pt-[11px] *:pr-3 *:pb-2.5 *:font-bold *:first:pl-4">
              <th scope="col" className="sm:w-[245px]">
                ชื่อ
              </th>
              <th scope="col" className="sm:w-[267px]">
                บทบาท
              </th>
              <th scope="col">เห็นอะไร</th>
              <td className="sm:w-[129px]" />
            </tr>
          </thead>
          <tbody className="max-sm:block">
            {rows.map(({ person, role }) => (
              <tr
                key={person.id + role}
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
                <td className={cell}>{about[role].name}</td>
                <td className={cell}>{about[role].sees}</td>
                <td className="sm:border-b sm:border-line">
                  <button
                    type="button"
                    className={`${quietButton} max-sm:-ml-3`}
                    aria-label={`แก้สิทธิ์ ${person.name}`}
                    onClick={() => setEditing(person)}
                  >
                    แก้สิทธิ์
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
        <EditRoles
          person={editing === "new" ? undefined : editing}
          people={people}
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
