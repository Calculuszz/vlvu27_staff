"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  Chip,
  ErrorText,
  Field,
  plainButton,
  quietButton,
} from "@/components/ui";
import { findPeople, similarPeople } from "@/lib/thanks/match";
import {
  type Choice,
  chosenFrom,
  departmentOf,
  describeReceivers,
  inLines,
  named,
  unclearNames,
} from "@/lib/thanks/receivers";
import type { Person } from "@/lib/thanks/schema";

const without = (list: string[], one: string) =>
  list.filter((other) => other !== one);

/** Ticking a department gives a place to type names, or to tick all of it. */
export function Receivers({
  people,
  departments,
  choice,
  disabled,
  error,
  onChange,
}: {
  people: Person[];
  departments: string[];
  choice: Choice;
  disabled: boolean;
  error?: string;
  onChange: (choice: Choice) => void;
}) {
  /** The list of departments is long, so it only shows while choosing. */
  const [picking, setPicking] = useState(false);
  const bar = useRef<HTMLButtonElement>(null);
  const { open, folded, whole, added, typed, tried } = choice;
  const chosen = chosenFrom(choice, people);
  const all = departments.every((name) => whole.includes(name));

  function toggleAll() {
    const every = all ? [] : departments;
    onChange({
      open: every,
      folded: every,
      whole: every,
      added: [],
      typed: {},
      tried: [],
    });
  }

  function toggleDepartment(name: string) {
    if (!open.includes(name))
      return onChange({ ...choice, open: [...open, name] });
    // Nobody stays chosen out of sight.
    onChange({
      open: without(open, name),
      folded: without(folded, name),
      whole: without(whole, name),
      added: added.filter((person) => departmentOf(person) !== name),
      typed: { ...typed, [name]: "" },
      tried: without(tried, name),
    });
  }

  /** Puts someone on the list, from the name typed in a department. */
  function add(person: Person, from: string) {
    const department = departmentOf(person);
    onChange({
      ...choice,
      open: open.includes(department) ? open : [...open, department],
      added: added.some(({ id }) => id === person.id)
        ? added
        : [...added, person],
      typed: { ...typed, [from]: "" },
      tried: without(tried, from),
    });
    // What was pressed is gone, so go back to where the name was typed.
    document
      .getElementById(`names-${from}`)
      ?.querySelector<HTMLInputElement>("input:not([type])")
      ?.focus();
  }

  function addTyped(name: string) {
    const exact = named(people, name, typed[name]);
    if (exact.length === 1) add(exact[0]!, name);
    else if (typed[name]?.trim())
      onChange({ ...choice, tried: [...without(tried, name), name] });
  }

  /** Where to type names, or tick everyone, in one department. */
  function panel(name: string) {
    const members = people.filter((person) => departmentOf(person) === name);
    const text = typed[name] ?? "";
    const exact = named(people, name, text);
    const unclear =
      tried.includes(name) && unclearNames(choice, people).includes(name);
    const found =
      exact.length > 1
        ? exact
        : unclear
          ? [
              ...findPeople(members, text),
              ...people.filter(
                (person) => named([person], departmentOf(person), text).length,
              ),
            ]
          : [];
    const matches = (
      found.length > 0 || !unclear ? found : similarPeople(people, text)
    ).slice(0, 8);
    const here = added.filter((person) => departmentOf(person) === name);
    return (
      <div
        key={name}
        id={`names-${name}`}
        role="group"
        aria-label={name}
        className="flex flex-col items-start gap-2"
      >
        <div className="flex w-full items-center justify-between gap-3">
          <p className="leading-6 font-bold">{name}</p>
          <button
            type="button"
            aria-label={`เอาฝ่าย ${name} ออก`}
            className={quietButton}
            onClick={() => {
              toggleDepartment(name);
              bar.current?.focus();
            }}
          >
            เอาออก
          </button>
        </div>
        {members.length === 0 ? (
          <p className="leading-6">
            ยังส่งถึงฝ่ายนี้ไม่ได้ เพราะยังไม่มีใครในฝ่ายเคยเข้าสู่ระบบ
          </p>
        ) : (
          <>
            <Chip
              type="checkbox"
              checked={whole.includes(name)}
              onChange={() =>
                onChange({
                  ...choice,
                  whole: whole.includes(name)
                    ? without(whole, name)
                    : [...whole, name],
                  added: added.filter(
                    (person) => departmentOf(person) !== name,
                  ),
                  typed: { ...typed, [name]: "" },
                  tried: without(tried, name),
                })
              }
            >
              ทุกคนในฝ่ายนี้ ({members.length} คน)
            </Chip>
            {!whole.includes(name) && (
              <>
                {here.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {here.map((person) => (
                      <Chip
                        key={person.id}
                        type="checkbox"
                        checked
                        onChange={() =>
                          onChange({
                            ...choice,
                            added: added.filter(({ id }) => id !== person.id),
                          })
                        }
                      >
                        {person.name}
                        {person.detail && ` (${person.detail})`}
                      </Chip>
                    ))}
                  </div>
                )}
                <div className="w-full">
                  <Field
                    label={`ชื่อเล่นคนในฝ่าย ${name}`}
                    placeholder="พิมพ์ชื่อเล่น"
                    value={text}
                    autoComplete="off"
                    enterKeyHint="done"
                    error={
                      exact.length > 1
                        ? "มีหลายคนชื่อนี้ เลือกคนที่หมายถึง"
                        : unclear
                          ? `ไม่มีชื่อ “${text.trim()}” ในฝ่ายนี้`
                          : undefined
                    }
                    onChange={(event) =>
                      onChange({
                        ...choice,
                        typed: { ...typed, [name]: event.target.value },
                        tried: without(tried, name),
                      })
                    }
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      if (event.nativeEvent.isComposing) return;
                      event.preventDefault();
                      addTyped(name);
                    }}
                  />
                </div>
                {matches.length > 0 && (
                  <div role="group" aria-label="เลือกคนรับ">
                    {exact.length < 2 && (
                      <p className="mb-1.5 leading-6">หมายถึงคนนี้หรือเปล่า</p>
                    )}
                    <div className="flex flex-wrap gap-1.5">
                      {matches.map((person) => (
                        <Chip
                          key={person.id}
                          type="checkbox"
                          checked={false}
                          onChange={() => add(person, name)}
                        >
                          {person.name} (
                          {[
                            departmentOf(person) !== name &&
                              departmentOf(person),
                            person.detail,
                          ]
                            .filter(Boolean)
                            .join(", ") || name}
                          )
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
                {text.trim() && (
                  <button
                    type="button"
                    className={quietButton}
                    onClick={() => addTyped(name)}
                  >
                    เพิ่มอีกคน
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-5">
      <legend className="mb-1 leading-6 font-bold">ถึงใคร</legend>
      <div>
        <button
          ref={bar}
          type="button"
          aria-expanded={picking}
          className={`${plainButton} w-full justify-between! py-3.5 text-left`}
          onClick={() => setPicking(!picking)}
        >
          <span className="min-w-0">
            เลือกฝ่าย{" "}
            {open.length > 0 && (
              <span className="block font-normal">
                {all
                  ? "ทุกฝ่าย"
                  : open.length > 3
                    ? `เลือกแล้ว ${open.length} ฝ่าย`
                    : departments
                        .filter((name) => open.includes(name))
                        .join(", ")}
              </span>
            )}
          </span>
          <Image
            src="/icons/caret-right.svg"
            alt=""
            width={22}
            height={22}
            className={`shrink-0 ${picking ? "-rotate-90" : "rotate-90"}`}
          />
        </button>
        {picking && (
          <div
            role="group"
            aria-label="ฝ่าย"
            className="mt-4 flex flex-col items-start gap-4"
          >
            <Chip type="checkbox" checked={all} onChange={toggleAll}>
              ทุกฝ่าย
            </Chip>
            {inLines(departments).map((line) => (
              <div key={line[0]} className="flex flex-wrap gap-1.5">
                {line.map((name) => (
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
            ))}
            <button
              type="button"
              className={quietButton}
              onClick={() => {
                setPicking(false);
                // The list above is gone, so go back to where it was opened.
                bar.current?.focus();
              }}
            >
              เลือกฝ่ายเสร็จแล้ว
            </button>
          </div>
        )}
      </div>

      {departments
        .filter((name) => open.includes(name) && !folded.includes(name))
        .map(panel)}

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
