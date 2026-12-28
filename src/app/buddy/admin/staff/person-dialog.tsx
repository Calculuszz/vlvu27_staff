"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import {
  ErrorText,
  Field,
  mainButton,
  Picker,
  plainButton,
  quietButton,
} from "@/components/ui";
import type { StaffPerson } from "@/lib/staff/admin";
import {
  fieldNames,
  type StaffField,
  staffFields,
  staffInput,
  type StaffInput,
} from "@/lib/staff/schema";
import { saveStaff, setStaffActive } from "./actions";

const offline = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
const empty = Object.fromEntries(
  staffFields.map((field) => [field, ""]),
) as StaffInput;

const hints: Partial<Record<StaffField, string>> = {
  student_id: "10 หลัก ใช้เข้าสู่ระบบด้วยอีเมลนิสิต",
  email: "ใส่เมื่อเข้าสู่ระบบด้วยอีเมลอื่น เช่น Gmail",
  favorite_foods: "ไม่เกิน 5 อย่าง คั่นด้วยเครื่องหมายจุลภาค",
};

/** Adds someone, changes them, or turns them off and on. */
export function PersonDialog({
  person,
  departments,
  onClose,
}: {
  /** Missing for someone new. */
  person?: StaffPerson;
  departments: string[];
  /** With what was done, or nothing when it was closed. */
  onClose: (done?: string) => void;
}) {
  const [draft, setDraft] = useState<StaffInput>(person ?? empty);
  const [checked, setChecked] = useState(false);
  /** What needs a second press. */
  const [asking, setAsking] = useState<"login" | "off">();
  const [problem, setProblem] = useState<string>();
  const [busy, startWork] = useTransition();

  const parsed = staffInput.safeParse(draft);
  const errors: Partial<Record<PropertyKey, string>> = {};
  if (checked && !parsed.success) {
    for (const { path, message } of parsed.error.issues) {
      errors[path[0]!] ??= message;
    }
  }
  const name = person && (person.nickname || person.full_name || "คนนี้");

  function run(work: () => Promise<string | undefined>, done: string) {
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = await work();
      } catch {
        refused = offline;
      }
      startWork(() => {
        if (refused) setProblem(refused);
        else onClose(done);
      });
    });
  }

  function save() {
    setChecked(true);
    setProblem(undefined);
    if (!parsed.success) return;
    const { data } = parsed;
    const newLogin =
      person?.signed_in &&
      (data.student_id !== person.student_id || data.email !== person.email);
    if (newLogin && asking !== "login") return setAsking("login");
    run(
      () => saveStaff(person?.id ?? null, data),
      person ? `บันทึกข้อมูลของ ${name} แล้ว` : "เพิ่มคนใหม่แล้ว",
    );
  }

  function setActive(active: boolean) {
    run(
      () => setStaffActive(person!.id, active),
      active ? `เปิดให้ ${name} เข้าเว็บแล้ว` : `ปิดไม่ให้ ${name} เข้าเว็บแล้ว`,
    );
  }

  if (asking === "off") {
    return (
      <Dialog
        key="off"
        title={`ปิดไม่ให้ ${name} เข้าเว็บ`}
        busy={busy}
        onClose={() => onClose()}
        onSubmit={() => setActive(false)}
      >
        <p className="mt-2">
          คนนี้จะเข้าเว็บไม่ได้ทันที ข้อมูลเดิมยังอยู่ และเปิดให้เข้าใหม่ได้ทุกเมื่อ ถ้ามีคู่บัดดี้แล้ว
          คู่ของเขาจะยังอ่านแชทเดิมได้แต่ส่งต่อไม่ได้ จนกว่าจะเปลี่ยนคู่ที่หน้าคู่
        </p>
        <div role="alert" className="mt-3 flex empty:hidden">
          {problem && <ErrorText>{problem}</ErrorText>}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            autoFocus
            disabled={busy}
            className={plainButton}
            onClick={() => onClose()}
          >
            ยกเลิก
          </button>
          <button type="submit" disabled={busy} className={quietButton}>
            {busy ? "กำลังปิด…" : "ยืนยันปิด"}
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={person ? "แก้ข้อมูล" : "เพิ่มคน"}
      busy={busy}
      onClose={() => onClose()}
      onSubmit={save}
    >
      <fieldset disabled={busy} className="mt-2 flex min-w-0 flex-col gap-3">
        {staffFields.map((field) =>
          field === "department" ? (
            <Picker
              key={field}
              label={fieldNames.department}
              value={draft.department}
              options={[
                { value: "", name: "ยังไม่รู้" },
                ...departments.map((value) => ({ value, name: value })),
              ]}
              onChange={(department) => setDraft({ ...draft, department })}
            />
          ) : (
            <Field
              key={field}
              label={fieldNames[field]}
              value={draft[field]}
              error={errors[field]}
              hint={hints[field]}
              maxLength={200}
              autoComplete="off"
              inputMode={
                field === "student_id" || field === "year"
                  ? "numeric"
                  : field === "email"
                    ? "email"
                    : undefined
              }
              onChange={(event) => {
                setAsking(undefined);
                setDraft({ ...draft, [field]: event.target.value });
              }}
            />
          ),
        )}
      </fieldset>
      <div role="alert" className="mt-3 flex flex-col gap-2 empty:hidden">
        {asking === "login" && (
          <p className="surface-outline bg-danger-soft px-3 py-2">
            <b>{name} เคยเข้าเว็บแล้ว</b> บัญชีที่เข้าอยู่ยังใช้ได้เหมือนเดิม
            รหัสหรืออีเมลใหม่จะใช้แสดงและเทียบไฟล์ กดยืนยันถ้าถูกแล้ว
          </p>
        )}
        {checked && !parsed.success && (
          <ErrorText>ยังบันทึกไม่ได้ ดูช่องที่มีข้อความสีแดง</ErrorText>
        )}
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        {person && (
          <button
            type="button"
            disabled={busy}
            className={`${quietButton} mr-auto`}
            onClick={() => {
              setProblem(undefined);
              if (person.active) setAsking("off");
              else setActive(true);
            }}
          >
            {person.active ? "ปิดไม่ให้เข้าเว็บ" : "เปิดให้เข้าเว็บ"}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          className={plainButton}
          onClick={() => onClose()}
        >
          ยกเลิก
        </button>
        <button type="submit" disabled={busy} className={mainButton}>
          {busy ? "กำลังบันทึก…" : asking ? "ยืนยันบันทึก" : "บันทึก"}
        </button>
      </div>
    </Dialog>
  );
}
