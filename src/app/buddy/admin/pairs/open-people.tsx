"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { Polaroid } from "@/components/polaroid";
import {
  ErrorText,
  Field,
  focusRing,
  mainButton,
  Picker,
  quietButton,
} from "@/components/ui";
import {
  detailsOf,
  type OpenPerson,
  type Pair,
  pairWarnings,
  roleNames,
} from "@/lib/pairs/pairs";
import { initial } from "@/lib/staff/initial";
import { findPeople } from "@/lib/thanks/match";
import { setPair } from "./actions";
import { KraftCard } from "./layout-parts";

/** With more people than this it takes a search to find someone. */
const few = 6;
const looks = [
  { tone: "lilac", tilt: "-rotate-4" },
  { tone: "sun", tilt: "rotate-4" },
  { tone: "teal", tilt: "-rotate-1" },
] as const;

const canBe = (buddy: OpenPerson, budder: OpenPerson) =>
  buddy.open.includes("buddy") && budder.open.includes("budder");

/** What tells someone apart from the others, when the name is not enough. */
function noteOf(person: OpenPerson, people: OpenPerson[]) {
  if (person.open.length === 1) return `ขาด ${roleNames[person.open[0]!]}`;
  const twin = people.some(
    ({ id, name }) => id !== person.id && name === person.name,
  );
  return twin && (person.full_name || person.department);
}

/** Everyone who can still be paired. Choosing two shows who they are. */
export function OpenPeople({
  people,
  pairs,
  onDone,
}: {
  people: OpenPerson[];
  pairs: Pair[];
  onDone: (message: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  /** In the order they were chosen: the first one is the buddy. */
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [problem, setProblem] = useState<string>();
  const [saving, startSaving] = useTransition();

  // Someone else may have paired them in the meantime.
  const chosen = chosenIds.flatMap(
    (id) => people.find((person) => person.id === id) ?? [],
  );
  const [first, second] = chosen;
  const both = first && second;
  const swapped = both && !canBe(first, second) && canBe(second, first);
  const buddy = swapped ? second : first;
  const budder = swapped ? first : second;
  const possible = buddy && budder && canBe(buddy, budder);
  const warnings = possible ? pairWarnings(buddy, budder, pairs) : [];

  const departments = [
    ...new Set(people.map((person) => person.department).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "th"));
  const inDepartment = people.filter(
    (person) => !department || person.department === department,
  );
  const wanted = query.trim().toLowerCase();
  const shown = wanted
    ? [
        ...new Set([
          ...findPeople(inDepartment, query),
          ...inDepartment.filter(
            ({ full_name, faculty, student_id }) =>
              full_name.toLowerCase().includes(wanted) ||
              faculty.toLowerCase().includes(wanted) ||
              student_id.startsWith(wanted),
          ),
        ]),
      ]
    : inDepartment;
  const partly = people.some(({ open }) => open.length === 1);

  function choose(ids: string[]) {
    setProblem(undefined);
    setChosenIds(ids);
  }

  function save() {
    if (!both) return setProblem("เลือก 2 คนก่อน");
    if (!possible) return;
    setProblem(undefined);
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await setPair({ buddy: buddy.id, budder: budder.id });
      } catch {
        refused = "เชื่อมต่อไม่ได้ ไม่แน่ใจว่าจับคู่แล้วหรือยัง ต่อเน็ตแล้วกดอีกครั้งได้ ไม่เกิดคู่ซ้ำ";
      }
      startSaving(() => {
        if (refused) return setProblem(refused);
        setChosenIds([]);
        onDone(`จับคู่ ${buddy.name} กับ ${budder.name} แล้ว`);
      });
    });
  }

  return (
    <KraftCard
      className="pt-[25px] pr-[33px] pb-[22px] pl-[37px] xl:mt-[15px] xl:ml-0.5 xl:w-[318px] xl:rotate-1"
      tapeClassName="-top-[15px] -rotate-3"
    >
      <h2 className="text-[21px] leading-8 font-bold">
        {partly ? "ยังมีคู่ไม่ครบ" : "ยังไม่มีคู่"}{" "}
        <span className="font-head font-bold">{people.length}</span> คน
      </h2>
      {people.length === 0 ? (
        <p className="mt-2">ทุกคนมีคู่ครบแล้ว</p>
      ) : (
        <>
          <p className="mt-[13px]">เลือก 2 คนแล้วจับคู่</p>
          {people.length > few && (
            <div className="mt-2 flex flex-col gap-2">
              <Field
                label="ค้นหา"
                placeholder="ชื่อ ฝ่าย หรือคณะ"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {departments.length > 1 && (
                <Picker
                  label="ฝ่าย"
                  value={department}
                  options={[
                    { value: "", name: "ทุกฝ่าย" },
                    ...departments.map((name) => ({ value: name, name })),
                  ]}
                  onChange={setDepartment}
                />
              )}
              <p role="status" className="text-sm leading-[22px] empty:hidden">
                {(wanted || department) && `เจอ ${shown.length} คน`}
              </p>
            </div>
          )}
          <ul
            aria-label="คนที่เลือกได้"
            className="-mx-2 mt-0.5 grid max-h-[420px] grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-x-1.5 gap-y-2 overflow-y-auto px-2 pt-2"
          >
            {shown.map((person) => {
              const { id, name } = person;
              const { tone, tilt } = looks[people.indexOf(person) % 3]!;
              const checked = chosen.includes(person);
              const note = noteOf(person, people);
              return (
                <li key={id} className="min-w-0">
                  <label
                    className={`relative flex flex-col items-center rounded-control has-disabled:opacity-60 ${focusRing} ${checked || chosen.length < 2 ? "cursor-pointer" : ""}`}
                  >
                    <Polaroid
                      letter={initial(name)}
                      size="medium"
                      tone={tone}
                      className={tilt}
                    />
                    <span className="mt-1 flex min-h-7 max-w-full items-center gap-2.5">
                      <input
                        type="checkbox"
                        className="absolute inset-0 cursor-[inherit] opacity-0"
                        checked={checked}
                        disabled={saving || (!checked && chosen.length === 2)}
                        onChange={() =>
                          choose(
                            checked
                              ? chosenIds.filter((other) => other !== id)
                              : [...chosen.map((other) => other.id), id],
                          )
                        }
                      />
                      <span className="grid size-5 shrink-0 place-items-center bg-[url(/textures/crayon-box.png)] bg-contain">
                        {checked && (
                          <Image
                            src="/textures/crayon-check.png"
                            alt=""
                            width={20}
                            height={18}
                          />
                        )}
                      </span>
                      <span className="min-w-0 leading-6 font-semibold wrap-anywhere">
                        {name}
                      </span>
                    </span>
                    {note && (
                      <span className="max-w-full text-center text-sm leading-[18px] wrap-anywhere">
                        {note}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
          {buddy && (
            <div aria-live="polite" className="mt-3 text-[15px] leading-6">
              {both ? (
                <>
                  {possible &&
                    (
                      [
                        ["Buddy", buddy],
                        ["Budder", budder!],
                      ] as const
                    ).map(([role, person]) => (
                      <p key={role} className="wrap-anywhere">
                        <span className="font-head font-bold">{role}</span>{" "}
                        <b>{person.name}</b>{" "}
                        <span className="block text-sm leading-[22px]">
                          {detailsOf(person)}
                        </span>
                      </p>
                    ))}
                  {!possible && (
                    <p>
                      จับคู่กันไม่ได้ เพราะ {first.name} กับ {second.name} ขาด{" "}
                      {roleNames[first.open[0]!]} เหมือนกัน
                    </p>
                  )}
                  {possible && canBe(budder!, buddy) && (
                    <button
                      type="button"
                      disabled={saving}
                      className={`${quietButton} -ml-3`}
                      onClick={() => choose([budder!.id, buddy.id])}
                    >
                      สลับ Buddy กับ Budder
                    </button>
                  )}
                  {warnings.map((warning) => (
                    <p key={warning} className="mt-1 font-bold text-danger">
                      {warning} แต่ยังจับคู่ได้
                    </p>
                  ))}
                </>
              ) : (
                <p className="wrap-anywhere">
                  <b>{buddy.name}</b>{" "}
                  <span className="block text-sm leading-[22px]">
                    {detailsOf(buddy)}
                  </span>
                </p>
              )}
            </div>
          )}
          <div role="alert" className="mt-2 flex empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
          <button
            type="button"
            disabled={saving || Boolean(both && !possible)}
            className={`mt-[11px] w-full ${mainButton}`}
            onClick={save}
          >
            {saving ? "กำลังจับคู่…" : "จับคู่ที่เลือก"}
          </button>
        </>
      )}
    </KraftCard>
  );
}
