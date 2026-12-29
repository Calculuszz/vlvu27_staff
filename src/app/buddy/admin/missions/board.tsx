"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { Cassette } from "@/components/cassette";
import { Dialog } from "@/components/dialog";
import {
  ErrorText,
  Field,
  focusRing,
  mainButton,
  plainButton,
  Tag,
} from "@/components/ui";
import {
  MAX_DETAILS,
  MAX_TITLE,
  type Mission,
  missionInput,
  type MissionInput,
  type MissionKind,
  type MissionStatus,
  points,
} from "@/lib/missions/schema";
import { closeMission, saveMission } from "./actions";

const page = "/buddy/admin/missions";

const statuses: Record<
  MissionStatus,
  { name: string; tone: React.ComponentProps<typeof Tag>["tone"] }
> = {
  open: { name: "เปิดอยู่", tone: "ok" },
  scheduled: { name: "ยังไม่เปิด", tone: "plain" },
  draft: { name: "ร่าง", tone: "busy" },
  closed: { name: "ปิดแล้ว", tone: "busy" },
};

const kinds: { kind: MissionKind; name: string; score: string }[] = [
  {
    kind: "weekly",
    name: "รายสัปดาห์",
    score: `${points.weekly} คะแนน ทำต่อเนื่องเพิ่ม ${points.streak}`,
  },
  { kind: "special", name: "พิเศษ", score: `${points.special} คะแนน` },
];

function KindChoice({
  name,
  score,
  ...input
}: { name: string; score: string } & Omit<
  React.ComponentProps<"input">,
  "name"
> & { checked: boolean }) {
  return (
    <label
      className={`-m-1.5 flex min-h-[122px] items-start gap-3 px-[21px] py-[19px] ${focusRing} ${
        input.checked ? "surface-paper-blush" : "surface-paper"
      } ${input.disabled ? "" : "cursor-pointer"}`}
    >
      <input {...input} type="radio" name="kind" className="sr-only" />
      <span className="grid size-[30px] shrink-0 place-items-center">
        {input.checked ? (
          <Image
            src="/heart.png"
            alt=""
            width={36}
            height={34}
            className="max-w-none -rotate-6"
          />
        ) : (
          <Image
            src="/textures/crayon-ring.png"
            alt=""
            width={26}
            height={26}
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block font-bold">{name}</span>{" "}
        <span className="block text-sm leading-[22px] text-ink-muted">
          {score}
        </span>
      </span>
    </label>
  );
}

function DetailsBox({
  error,
  ...input
}: { error?: string } & React.ComponentProps<"textarea">) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="leading-6 font-bold">
        วิธีทำ
      </label>
      <textarea
        {...input}
        id={id}
        maxLength={MAX_DETAILS}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="block field-sizing-content min-h-[124px] w-full resize-none surface-outline bg-surface px-3.5 py-[11px] outline-none placeholder:text-ink-muted"
      />
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}

type BoardProps = {
  missions: Mission[];
  /** The mission in the form. Missing for a new one. */
  mission?: Mission;
  /** What a new mission starts with. */
  suggestion: MissionInput;
  /** Whether the visitor comes from adding this mission. */
  added?: boolean;
};

/**
 * Next.js hides a page on navigation and keeps its state. Leaving this one
 * discards what was not saved, so coming back starts from the saved mission.
 */
export function MissionBoard(props: BoardProps) {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => () => setVisit((current) => current + 1), []);
  return <MissionFields key={visit} {...props} />;
}

const inputOf = ({
  title,
  details,
  kind,
  weekNo,
  startsOn,
  endsOn,
}: MissionInput): MissionInput => ({
  title,
  details,
  kind,
  weekNo,
  startsOn,
  endsOn,
});

const same = (a: MissionInput, b: MissionInput) =>
  JSON.stringify(a) === JSON.stringify(b);

const published = "ลงภารกิจแล้ว";
const draftSaved = "บันทึกร่างแล้ว Staff ยังไม่เห็น";

function MissionFields({ missions, mission, suggestion, added }: BoardProps) {
  const [saved, setSaved] = useState(() => inputOf(mission ?? suggestion));
  const [draft, setDraft] = useState(saved);
  const [checked, setChecked] = useState(false);
  const [closing, setClosing] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [notice, setNotice] = useState(
    added && mission
      ? mission.status === "draft"
        ? draftSaved
        : published
      : undefined,
  );
  const [busy, startWork] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const lockId = useId();
  const router = useRouter();

  // Saving and closing bring back what the database now holds.
  if (mission && !same(saved, inputOf(mission))) {
    setSaved(inputOf(mission));
    setDraft(inputOf(mission));
  }

  const status = mission?.status ?? "draft";
  const locked = mission?.confirmed ?? false;
  const changed = !same(draft, saved);

  const errors: Partial<Record<PropertyKey, string>> = {};
  if (checked) {
    for (const issue of missionInput.safeParse(draft).error?.issues ?? []) {
      errors[issue.path[0]!] ??= issue.message;
    }
  }
  const mistakes = Object.keys(errors).length > 0;

  function change(patch: Partial<MissionInput>) {
    setDraft({ ...draft, ...patch });
    setProblem(undefined);
    setNotice(undefined);
  }

  function work(run: () => Promise<string | undefined>, done: string) {
    setNotice(undefined);
    setProblem(undefined);
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = await run();
      } catch {
        refused = "เชื่อมต่อไม่ได้ ข้อมูลยังอยู่ในหน้านี้ ลองอีกครั้ง";
      }
      // Together with the new list from the server.
      startWork(() => {
        setClosing(false);
        setProblem(refused);
        if (!refused) setNotice(done);
      });
    });
  }

  function save(publish: boolean, done: string) {
    const parsed = missionInput.safeParse(draft);
    setChecked(!parsed.success);
    if (!parsed.success) {
      setNotice(undefined);
      setProblem(undefined);
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLElement>("[aria-invalid=true]")
          ?.focus(),
      );
      return;
    }
    work(async () => {
      const result = await saveMission(
        mission?.id ?? null,
        parsed.data,
        publish,
      );
      if ("error" in result) return result.error;
      // The page of the new mission says that it was added.
      if (!mission) router.replace(`${page}/${result.id}?added=1`);
    }, done);
  }

  function close() {
    work(() => closeMission(mission!.id), "ปิดภารกิจแล้ว");
  }

  /** For links that leave the form. */
  function keepDraft(event: React.MouseEvent) {
    const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
    if (!changed || newTab) return;
    if (!window.confirm("ทิ้งข้อมูลที่ยังไม่ได้บันทึกไหม")) event.preventDefault();
  }

  return (
    <>
      <form
        ref={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (status === "draft") save(true, published);
          else save(true, "บันทึกแล้ว");
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <header>
            <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
              จัดการภารกิจ
            </h1>
            <p>ชื่อภารกิจจะขึ้นบนฉลากเทปที่ Staff เห็น</p>
          </header>
          <div className="flex flex-wrap gap-2">
            {mission && (
              <Link
                href={`${page}/new`}
                className={plainButton}
                onClick={keepDraft}
              >
                <Image src="/icons/plus.svg" alt="" width={24} height={24} />
                เพิ่มภารกิจ
              </Link>
            )}
            {status === "open" && (
              <button
                type="button"
                disabled={busy}
                className={`${plainButton} text-danger`}
                onClick={() => {
                  setProblem(undefined);
                  setClosing(true);
                }}
              >
                ปิดภารกิจ
              </button>
            )}
            {status === "scheduled" && !locked && (
              <button
                type="button"
                disabled={busy}
                className={plainButton}
                onClick={() => save(false, "เปลี่ยนกลับเป็นร่างแล้ว")}
              >
                กลับเป็นร่าง
              </button>
            )}
            {status === "draft" && (
              <button
                type="button"
                disabled={busy}
                className={plainButton}
                onClick={() => save(false, draftSaved)}
              >
                บันทึกร่าง
              </button>
            )}
            <button type="submit" disabled={busy} className={mainButton}>
              {busy ? "กำลังบันทึก…" : status === "draft" ? "ลงภารกิจ" : "บันทึก"}
            </button>
          </div>
        </div>

        <div role="alert" className="mt-3 flex empty:hidden">
          {(mistakes || (problem && !closing)) && (
            <ErrorText>
              {mistakes ? "ยังบันทึกไม่ได้ ดูช่องที่มีข้อความสีแดง" : problem}
            </ErrorText>
          )}
        </div>
        <div
          role="status"
          className="mt-3 rounded-control bg-ok-soft px-4 py-3 font-bold text-ok empty:hidden"
        >
          {notice}
        </div>

        <div className="mt-[22px] grid items-start gap-x-[26px] gap-y-8 xl:grid-cols-[491fr_451fr]">
          <fieldset
            disabled={busy}
            className="flex min-w-0 flex-col gap-[14px]"
          >
            <Field
              label="ชื่อภารกิจ"
              value={draft.title}
              maxLength={MAX_TITLE}
              autoComplete="off"
              error={errors.title}
              onChange={(event) => change({ title: event.target.value })}
            />
            <DetailsBox
              value={draft.details}
              error={errors.details}
              onChange={(event) => change({ details: event.target.value })}
            />
            <div className="grid gap-x-3 gap-y-[14px] sm:grid-cols-2">
              <Field
                label="วันเริ่ม"
                type="date"
                value={draft.startsOn}
                error={errors.startsOn}
                onChange={(event) => change({ startsOn: event.target.value })}
              />
              <Field
                label="วันสิ้นสุด"
                type="date"
                value={draft.endsOn}
                min={draft.startsOn || undefined}
                error={errors.endsOn}
                onChange={(event) => change({ endsOn: event.target.value })}
              />
            </div>
            <fieldset
              disabled={locked}
              aria-describedby={locked ? lockId : undefined}
              className="min-w-0"
            >
              <legend className="pt-[3px] leading-6 font-bold">ประเภท</legend>
              <div className="mt-[5px] grid gap-3 sm:grid-cols-2">
                {kinds.map(({ kind, ...words }) => (
                  <KindChoice
                    key={kind}
                    {...words}
                    value={kind}
                    checked={draft.kind === kind}
                    disabled={locked}
                    onChange={() =>
                      change({
                        kind,
                        weekNo:
                          kind === "weekly" && !draft.weekNo
                            ? suggestion.weekNo
                            : draft.weekNo,
                      })
                    }
                  />
                ))}
              </div>
              {draft.kind === "weekly" && (
                <div className="mt-[14px] flex sm:w-[calc(50%-6px)]">
                  <Field
                    label="สัปดาห์ที่"
                    inputMode="numeric"
                    maxLength={2}
                    autoComplete="off"
                    value={draft.weekNo}
                    error={errors.weekNo}
                    onChange={(event) => change({ weekNo: event.target.value })}
                  />
                </div>
              )}
            </fieldset>
            {locked && (
              <p id={lockId} className="text-sm leading-[22px]">
                มีคนยืนยันภารกิจนี้แล้ว จึงเปลี่ยนประเภทและเลขสัปดาห์ไม่ได้
                เพื่อไม่ให้คะแนนที่ได้ไปแล้วเปลี่ยน
              </p>
            )}
          </fieldset>

          <div className="min-w-0">
            <figure className="flex flex-col items-center">
              <div className="flex w-full -rotate-3 justify-center">
                <Cassette title={draft.title} />
              </div>
              <figcaption className="mt-[14px] text-sm leading-[22px] text-ink-muted">
                ตัวอย่างที่ Staff เห็น
              </figcaption>
            </figure>
            {missions.length > 0 && (
              <ul aria-label="ภารกิจทั้งหมด" className="mt-[14px]">
                {missions.map(({ id, title, kind, weekNo, status }) => (
                  <li key={id} className="border-t-2 border-[#e3c4c2]">
                    <Link
                      href={`${page}/${id}`}
                      aria-current={id === mission?.id ? "true" : undefined}
                      className="-mr-1 flex min-h-[54px] items-center justify-between gap-3 font-bold hover:underline"
                      onClick={(event) => {
                        if (id !== mission?.id) keepDraft(event);
                      }}
                    >
                      <span className="min-w-0 py-3 wrap-anywhere">
                        {kind === "weekly" ? `สัปดาห์ที่ ${weekNo}` : "พิเศษ"}{" "}
                        {title}
                      </span>
                      <Tag tone={statuses[status].tone}>
                        {statuses[status].name}
                      </Tag>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </form>
      {closing && mission && (
        <Dialog
          title="ปิดภารกิจนี้เลยไหม"
          busy={busy}
          onClose={() => setClosing(false)}
          onSubmit={close}
        >
          <p className="mt-2">
            คู่ที่ยังยืนยันไม่ครบจะกดยืนยันไม่ได้อีก วันสิ้นสุดจะเปลี่ยนเป็นเมื่อวาน
            ถ้าจะเปิดใหม่ให้แก้วันสิ้นสุดแล้วบันทึก
          </p>
          {changed && (
            <p className="mt-2 font-bold">ข้อมูลที่แก้ไว้แต่ยังไม่ได้บันทึกจะหายไป</p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              autoFocus
              disabled={busy}
              className={plainButton}
              onClick={() => setClosing(false)}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`${plainButton} text-danger`}
            >
              {busy ? "กำลังปิด…" : "ยืนยันปิด"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
