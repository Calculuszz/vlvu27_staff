"use client";

import { useRef, useState } from "react";
import { Chip, ErrorText, Field, quietButton } from "@/components/ui";
import { findPeople, similarPeople } from "@/lib/thanks/match";
import {
  departmentOf,
  departmentsOf,
  describeReceivers,
} from "@/lib/thanks/receivers";
import type { Person } from "@/lib/thanks/schema";

const MAX_FOUND = 8;

/** Ticking departments shows who is in them, to tick one person or more. */
export function Receivers({
  people,
  chosen,
  disabled,
  error,
  onChange,
}: {
  people: Person[];
  chosen: Person[];
  disabled: boolean;
  error?: string;
  onChange: (chosen: Person[]) => void;
}) {
  const [open, setOpen] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  /** Everyone was ticked at once, so the long list stays folded. */
  const [all, setAll] = useState(false);
  const search = useRef<HTMLDivElement>(null);

  const departments = departmentsOf(people);
  const inDepartment = (name: string) =>
    people.filter((person) => departmentOf(person) === name);
  const isChosen = (person: Person) =>
    chosen.some(({ id }) => id === person.id);

  const searching = Boolean(query.trim());
  const found = searching ? findPeople(people, query) : [];
  const similar =
    searching && found.length === 0 ? similarPeople(people, query) : [];
  const matches = found.length > 0 ? found : similar;

  function toggle(person: Person) {
    onChange(
      isChosen(person)
        ? chosen.filter(({ id }) => id !== person.id)
        : [...chosen, person],
    );
  }

  const withoutDepartment = (name: string) =>
    chosen.filter((person) => departmentOf(person) !== name);

  function toggleDepartment(name: string) {
    setAll(false);
    if (!open.includes(name)) return setOpen([...open, name]);
    setOpen(open.filter((other) => other !== name));
    // Nobody stays ticked out of sight.
    onChange(withoutDepartment(name));
  }

  function toggleAll() {
    setAll(!all);
    setOpen(all ? [] : departments);
    onChange(all ? [] : people);
  }

  function pick(person: Person) {
    if (!isChosen(person)) toggle(person);
    const department = departmentOf(person);
    if (!open.includes(department)) setOpen([...open, department]);
    setQuery("");
    // What was pressed is gone, so go back to where the name was typed.
    search.current?.querySelector("input")?.focus();
  }

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-5">
      <legend className="mb-1 leading-6 font-bold">ถึงใคร</legend>
      <div role="group" aria-labelledby="departments">
        <p id="departments" className="mb-1.5 leading-6">
          ติ๊กฝ่ายก่อน เลือกได้หลายฝ่าย
        </p>
        <div className="flex flex-wrap gap-1.5">
          {departments.length > 1 && (
            <Chip type="checkbox" checked={all} onChange={toggleAll}>
              ทุกฝ่าย
            </Chip>
          )}
          {departments.map((name) => (
            <Chip
              key={name}
              type="checkbox"
              checked={open.includes(name)}
              onChange={() => toggleDepartment(name)}
            >
              {name}
            </Chip>
          ))}
        </div>
      </div>

      {!all &&
        departments
          .filter((name) => open.includes(name))
          .map((name) => {
            const members = inDepartment(name);
            const whole = members.every(isChosen);
            const press = whole ? "เอาออกทั้งฝ่าย" : "เลือกทั้งฝ่าย";
            return (
              <div key={name} role="group" aria-label={`คนในฝ่าย ${name}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  <p className="leading-6 font-bold">{name}</p>
                  {members.length > 1 && (
                    <button
                      type="button"
                      aria-label={`${press} ${name}`}
                      className={quietButton}
                      onClick={() =>
                        onChange([
                          ...withoutDepartment(name),
                          ...(whole ? [] : members),
                        ])
                      }
                    >
                      {press}
                    </button>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {members.map((person) => (
                    <Chip
                      key={person.id}
                      type="checkbox"
                      checked={isChosen(person)}
                      onChange={() => toggle(person)}
                    >
                      {person.name}
                    </Chip>
                  ))}
                </div>
              </div>
            );
          })}

      <div ref={search}>
        <Field
          label="หรือหาจากชื่อ"
          placeholder="พิมพ์ชื่อเล่น"
          value={query}
          autoComplete="off"
          error={
            searching && found.length === 0 ? "ไม่มีชื่อนี้ในรายชื่อ Staff" : undefined
          }
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !searching) return;
            event.preventDefault();
            if (found.length === 1) pick(found[0]!);
          }}
        />
        {matches.length > 0 && (
          <div
            role="group"
            aria-label={found.length > 0 ? "เลือกคนรับ" : "ชื่อที่คล้ายกัน"}
            className="mt-2"
          >
            {found.length === 0 && (
              <p className="mb-1.5 leading-6">หมายถึงคนนี้หรือเปล่า</p>
            )}
            <div className="flex flex-wrap gap-1.5">
              {matches.slice(0, MAX_FOUND).map((person) => (
                <Chip
                  key={person.id}
                  type="checkbox"
                  checked={isChosen(person)}
                  onChange={() => pick(person)}
                >
                  {person.name} ({departmentOf(person)})
                </Chip>
              ))}
            </div>
            {matches.length > MAX_FOUND && (
              <p className="mt-1 text-sm leading-[22px]">
                ยังมีอีก {matches.length - MAX_FOUND} คน พิมพ์ชื่อเพิ่มเพื่อให้เจอเร็วขึ้น
              </p>
            )}
          </div>
        )}
      </div>

      <div>
        <p role="status" className="leading-6 empty:hidden">
          {chosen.length > 0 && (
            <>
              <b>ส่งถึง</b> {describeReceivers(chosen, people)}
            </>
          )}
        </p>
        <div role="alert" className="flex empty:hidden">
          {error && <ErrorText>{error}</ErrorText>}
        </div>
      </div>
    </fieldset>
  );
}
