"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { preload } from "react-dom";
import { saveFoods } from "@/app/profile/foods/actions";
import { type Foods, FoodsField, withTyped } from "@/components/foods-field";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { Field, quietButton } from "@/components/ui";
import {
  aliasKey,
  type BuddyProfile,
  buddyProfileInput,
  FIRST_BIRTHDAY,
  isOwnName,
  MAX_EXPECTATION,
  MAX_HINT,
  today,
} from "@/lib/buddy-profile/schema";
import { signedOut } from "@/lib/staff/messages";
import { saveBuddyProfile } from "./actions";
import { PhotoPicker } from "./photo";

const titles = ["คู่จะเรียกคุณว่าอะไร", "ทิ้งคำใบ้ให้คู่เดา", "อีกนิดเดียวก็ครบเล่ม"];

const empty: BuddyProfile = {
  alias: "",
  hint: null,
  expectation: null,
  birthday: null,
  photo: null,
};

type Staff = {
  nickname: string | null;
  full_name: string | null;
  faculty: string | null;
  year: number | null;
  department: string | null;
};

/** What HR has already filled in, so nobody has to type it again. */
function FromHr({ staff }: { staff: Staff }) {
  const facts = [
    ["ชื่อ", staff.full_name ?? staff.nickname],
    ["คณะ", staff.faculty],
    ["ชั้นปี", staff.year],
    ["ฝ่าย", staff.department],
  ];
  return (
    <section aria-labelledby="from-hr" className="mt-[14.8px]">
      <h2
        id="from-hr"
        className="flex items-center gap-[7.8px] leading-6 font-bold"
      >
        <Image src="/icons/check.svg" alt="" width={20} height={20} />
        HR มีข้อมูลเหล่านี้แล้ว
      </h2>
      <dl className="mt-[5.4px] grid grid-cols-2 gap-x-4 gap-y-[7.4px]">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0">
            <dt className="text-sm leading-[22px] text-ink-muted">{name}</dt>
            <dd className="font-semibold wrap-anywhere">{value ?? "ยังไม่มี"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Handwriting on ruled lines, with its label on top. */
function Writing({
  label,
  hint,
  ...input
}: { label: string; hint: string } & React.ComponentProps<"textarea">) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="block leading-6 font-bold">
        {label}
      </label>
      <textarea
        {...input}
        id={id}
        rows={3}
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        className="mt-1 block field-sizing-content min-h-[102px] w-full resize-none font-hand text-lg ruled-lines outline-offset-4 outline-navy placeholder:text-ink-muted focus-visible:outline-2"
      />
      <p id={`${id}-hint`} className="mt-2 text-sm leading-[22px]">
        {hint}
      </p>
    </>
  );
}

/**
 * Three pages to fill in the first time, and to change things later. Each page is
 * saved before the next one opens, so nothing is lost when someone stops halfway.
 */
export function SetupForm({
  saved,
  savedFoods,
  staff,
  next,
}: {
  saved: BuddyProfile | null;
  savedFoods: string[];
  staff: Staff;
  /** Where to go after the last page. Without it the visitor stays here. */
  next?: string;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [profile, setProfile] = useState(saved ?? empty);
  const [foods, setFoods] = useState<Foods>({ list: savedFoods, text: "" });
  const [savedAlias, setSavedAlias] = useState(saved?.alias);
  const [aliasProblem, setAliasProblem] = useState<string>();
  const [photoStuck, setPhotoStuck] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const [saving, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const aliasBox = useRef<HTMLDivElement>(null);
  const shown = useRef(1);

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/warning.svg", { as: "image" });

  // Another page starts at its top, also for screen readers.
  useEffect(() => {
    if (shown.current === page) return;
    shown.current = page;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [page]);

  useEffect(() => {
    if (aliasProblem) aliasBox.current?.querySelector("input")?.focus();
  }, [aliasProblem]);

  const last = page === titles.length;

  function change(part: Partial<BuddyProfile>) {
    setProfile((before) => ({ ...before, ...part }));
    setDone(false);
  }

  function turnTo(other: number) {
    setPage(other);
    setProblem(undefined);
    setDone(false);
  }

  function refuseAlias(message: string) {
    setPage(1);
    setAliasProblem(message);
  }

  function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (photoStuck) return;
    setProblem(undefined);
    setDone(false);

    const parsed = buddyProfileInput.safeParse(profile);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "alias") refuseAlias(issue.message);
      else if (issue?.path[0] === "birthday") setProblem("วันเกิดไม่ถูกต้อง");
      else setProblem("ข้อความยาวเกินไป ลดลงแล้วลองอีกครั้ง");
      return;
    }
    const input = parsed.data;
    if (isOwnName(input.alias, [staff.nickname, staff.full_name])) {
      refuseAlias("ใช้ชื่อเล่นหรือชื่อจริงไม่ได้ คู่จะรู้ก่อนวันเฉลย");
      return;
    }
    const list = withTyped(foods);
    // The box already says that there are too many.
    if (!list) return;
    setFoods({ list, text: "" });

    startSaving(async () => {
      let refused: Awaited<ReturnType<typeof saveBuddyProfile>>;
      let other: string | undefined;
      try {
        refused = await saveBuddyProfile(input);
        other = refused?.other;
        if (!refused && page === 2) other = await saveFoods(list);
      } catch {
        other = "เน็ตหลุดระหว่างบันทึก ที่เขียนไว้ยังอยู่ครบ กดอีกครั้งได้เลย";
      }
      startSaving(() => {
        if (refused?.alias) return refuseAlias(refused.alias);
        if (other) return setProblem(other);
        setSavedAlias(input.alias);
        if (!last) turnTo(page + 1);
        else if (next) router.push(next as "/");
        else setDone(true);
      });
    });
  }

  const unchanged =
    savedAlias !== undefined &&
    aliasKey(savedAlias) === aliasKey(profile.alias);

  return (
    <>
      <form noValidate onSubmit={save} className="flex flex-1 flex-col">
        <p className="-mt-[13.8px] text-sm leading-[22px] text-ink-muted">
          หน้า {page} จาก {titles.length}
        </p>
        <h1
          ref={heading}
          tabIndex={-1}
          className="mt-[1.5px] text-[28px] leading-[42px] font-bold outline-none"
        >
          {titles[page - 1]}
        </h1>

        {page === 1 && (
          <>
            <PhotoPicker
              photo={profile.photo}
              caption={profile.alias}
              disabled={saving}
              onChange={(photo) => change({ photo })}
              onStuck={setPhotoStuck}
            />
            <div ref={aliasBox} className="mt-[18px] flex">
              <Field
                label="ชื่อในวงการ"
                placeholder="เช่น นักซิ่งสะพานลอย"
                value={profile.alias}
                autoComplete="off"
                readOnly={saving}
                error={aliasProblem}
                hint={
                  unchanged
                    ? "ใช้ชื่อนี้ได้"
                    : savedAlias
                      ? "เปลี่ยนแล้ว แชทเก่าจะขึ้นชื่อใหม่ด้วย"
                      : "2 ถึง 20 ตัวอักษร เปลี่ยนทีหลังได้"
                }
                onChange={(event) => {
                  setAliasProblem(undefined);
                  change({ alias: event.target.value });
                }}
              />
            </div>
            <FromHr staff={staff} />
          </>
        )}

        {page === 2 && (
          <>
            <div className="-mx-2.5 mt-3 px-[25px] py-7 surface-paper-sun">
              <Writing
                label="คำใบ้จากคุณ"
                hint="คู่จะเห็นข้อความนี้ อย่าใส่ชื่อจริงหรือ IG"
                placeholder="เช่น เราเดินมาจากตึกที่แมวเยอะที่สุด"
                value={profile.hint ?? ""}
                maxLength={MAX_HINT}
                readOnly={saving}
                onChange={(event) => change({ hint: event.target.value })}
              />
            </div>
            <h2 className="mt-5 text-[21px] leading-8 font-bold">ของที่ชอบกิน</h2>
            <p className="mb-2">คู่เห็นรายการนี้ เผื่ออยากซื้ออะไรมาฝาก</p>
            <FoodsField value={foods} disabled={saving} onChange={setFoods} />
          </>
        )}

        {page === 3 && (
          <>
            <div className="-mx-2.5 mt-3 px-[22px] pt-[59px] pb-6 surface-page">
              <Writing
                label="อยากได้อะไรจากโครงการนี้"
                hint="ไม่มีคำตอบถูกผิด ข้ามได้"
                placeholder="เช่น อยากมีเพื่อนต่างฝ่ายไว้กินข้าวด้วย"
                value={profile.expectation ?? ""}
                maxLength={MAX_EXPECTATION}
                readOnly={saving}
                onChange={(event) =>
                  change({ expectation: event.target.value })
                }
              />
            </div>
            <div className="mt-6 flex">
              <Field
                label="วันเกิด"
                type="date"
                min={FIRST_BIRTHDAY}
                max={today()}
                value={profile.birthday ?? ""}
                readOnly={saving}
                hint="HR ยังไม่มีข้อมูลนี้ ข้ามได้"
                onChange={(event) =>
                  change({ birthday: event.target.value || null })
                }
              />
            </div>
          </>
        )}

        <div className="mt-auto pt-8 pb-3">
          <p role="status" className="mb-2 text-center font-bold empty:hidden">
            {done && "บันทึกแล้ว"}
          </p>
          <div role="alert" className="mb-3 empty:hidden">
            {problem && problem !== signedOut && (
              <div className="surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
                <p className="text-base leading-7 font-bold">ยังบันทึกไม่สำเร็จ</p>
                <p>{problem}</p>
              </div>
            )}
          </div>
          {photoStuck ? (
            <button
              type="submit"
              disabled
              className="flex min-h-[58px] w-full items-center justify-center surface-outline bg-surface leading-6 font-bold text-ink-muted"
            >
              หน้าต่อไป
            </button>
          ) : (
            <SendButton sending={saving} sendingText="กำลังบันทึก…">
              {last ? "บันทึก" : "หน้าต่อไป"}
            </SendButton>
          )}
          {page > 1 && (
            <button
              type="button"
              disabled={saving}
              className={`${quietButton} mx-auto mt-2 flex!`}
              onClick={() => turnTo(page - 1)}
            >
              หน้าก่อนหน้า
            </button>
          )}
        </div>
      </form>
      {/* Not in the form, because it has a form of its own. */}
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </>
  );
}
