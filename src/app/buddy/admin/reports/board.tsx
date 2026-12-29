"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  ErrorText,
  mainButton,
  plainButton,
  quietButton,
  sticker,
  Tag,
} from "@/components/ui";
import type { MessageReport, ReportReview } from "@/lib/message-reports/schema";
import { reasons } from "@/lib/reports";
import { openSender, reviewReport } from "./actions";
import { choiceOf, ConfirmDialog, HrDialog } from "./dialogs";

/** Enough to tell messages apart. The rest is only shown on request. */
const PREVIEW = 24;

const kinds = { chat: "แชท", letter: "จดหมายลับ" };
const statusTags = {
  waiting: { tone: "danger", label: "รอตรวจ" },
  hidden: { tone: "busy", label: "ซ่อนแล้ว" },
  cleared: { tone: "ok", label: "ไม่พบปัญหา" },
} as const;

const reasonName = (id: MessageReport["reason"]) =>
  reasons.find((reason) => reason.id === id)?.label;

const letters = new Intl.Segmenter("th");

/** The beginning of a message, or nothing when it is short enough to show. */
function shortened(body: string) {
  const all = [...letters.segment(body.replace(/\s+/g, " "))];
  if (all.length <= PREVIEW) return;
  const start = all.slice(0, PREVIEW).map(({ segment }) => segment);
  return `${start.join("").trimEnd()}…`;
}

const cell =
  "sm:border-t sm:border-line sm:pt-[11px] sm:pb-2 sm:pl-4 sm:align-top";

function Row({
  item,
  chosen,
  onChoose,
}: {
  item: MessageReport;
  chosen: boolean;
  onChoose: () => void;
}) {
  const { tone, label } = statusTags[item.status];
  return (
    <tr className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:border-b max-sm:border-line max-sm:py-3 max-sm:last:border-0 sm:first:*:border-t-0">
      <th
        scope="row"
        className={`${cell} text-left leading-[26.5px] font-bold wrap-anywhere max-sm:col-start-1 max-sm:row-start-1`}
      >
        <button
          type="button"
          aria-pressed={chosen}
          className="block w-full text-left underline-offset-4 hover:underline aria-pressed:underline"
          onClick={onChoose}
        >
          “{shortened(item.body) ?? item.body}”
          <span className="block text-sm leading-[26.5px] text-ink-muted">
            {kinds[item.kind]} {item.reported}
          </span>
        </button>
      </th>
      <td
        className={`${cell} leading-[26px] max-sm:col-span-2 max-sm:row-start-2`}
      >
        <span className="sm:hidden">เหตุผล </span>
        {reasonName(item.reason)}
      </td>
      <td className={`${cell} max-sm:col-start-2 max-sm:row-start-1`}>
        <span className="block sm:-mt-1 sm:-ml-1">
          <Tag tone={tone}>{label}</Tag>
        </span>
      </td>
    </tr>
  );
}

/** Who sent a message is only shown on request, and the database records it. */
function Sender({ id }: { id: string }) {
  const [found, setFound] = useState<{ alias: string | null }>();
  const [problem, setProblem] = useState<string>();
  const [busy, startOpening] = useTransition();
  // Next.js keeps this page alive after leaving it. Coming back must not show a
  // name without recording it again.
  useEffect(() => () => setFound(undefined), []);

  function open() {
    startOpening(async () => {
      let result: Awaited<ReturnType<typeof openSender>>;
      try {
        result = await openSender(id);
      } catch {
        result = { problem: "เชื่อมต่อไม่ได้ ลองอีกครั้ง" };
      }
      startOpening(() => {
        setProblem("problem" in result ? result.problem : undefined);
        if (!("problem" in result)) setFound(result);
      });
    });
  }

  return (
    <>
      <div aria-live="polite" className="font-semibold wrap-anywhere">
        {found ? (
          (found.alias ?? "ยังไม่ได้ตั้งชื่อในวงการ")
        ) : (
          <button
            type="button"
            disabled={busy}
            className={`${quietButton} -my-2.5 -ml-3`}
            onClick={open}
          >
            ดูชื่อในวงการ
          </button>
        )}
      </div>
      {!found && (
        <p className="mt-1 text-sm leading-[22px] text-ink-muted">
          ระบบบันทึกว่าใครเปิดดูชื่อ
        </p>
      )}
      <div role="alert" className="flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
    </>
  );
}

const term = "mt-[5px] text-sm leading-[22px] text-ink-muted";

function Details({
  item,
  open,
  onOpen,
  onDecide,
  onForward,
}: {
  item: MessageReport;
  /** Whether to show all of a long message. */
  open: boolean;
  onOpen: () => void;
  onDecide: (decision: ReportReview["decision"]) => void;
  onForward: () => void;
}) {
  const short = open ? undefined : shortened(item.body);
  const decisions = (["hidden", "cleared"] as const).filter(
    (decision) => decision !== item.status,
  );
  return (
    <>
      <div className="-mx-2 mt-1 -rotate-1 px-[26px] py-[18px] surface-paper">
        <p className="max-h-80 overflow-y-auto wrap-anywhere whitespace-pre-line">
          {short ?? item.body}
        </p>
        {short && (
          <button
            type="button"
            className={`${quietButton} -mb-3 -ml-3`}
            onClick={onOpen}
          >
            อ่านทั้งข้อความ
          </button>
        )}
      </div>
      <dl>
        <dt className={term}>เหตุผล</dt>
        <dd className="font-semibold">{reasonName(item.reason)}</dd>
        {item.details && (
          <>
            <dt className={term}>คนที่รายงานเล่าว่า</dt>
            <dd className="wrap-anywhere whitespace-pre-line">
              {item.details}
            </dd>
          </>
        )}
        <dt className={term}>ส่งจาก</dt>
        <dd>
          <Sender id={item.id} />
        </dd>
      </dl>
      <div className="mt-3 flex flex-col gap-3">
        {decisions.map((decision, index) => (
          <button
            key={decision}
            type="button"
            className={index === 0 ? mainButton : plainButton}
            onClick={() => onDecide(decision)}
          >
            {choiceOf(decision, item.status).button}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={`${quietButton} mt-3`}
        onClick={onForward}
      >
        ส่งต่อให้ HR
      </button>
      <p className="mt-2 text-sm leading-[22px]">
        ถ้ามีเรื่องทำร้ายตัวเอง ให้ติดต่อ HR ที่ดูแล Mental Health หรือโทร{" "}
        <a href="tel:1323" className="font-bold underline">
          1323
        </a>
      </p>
    </>
  );
}

function Empty() {
  return (
    <div className="relative mt-[34px] max-w-[634px] pt-[202px] sm:ml-[45px]">
      <div className="absolute top-[11px] right-0 h-[294px] w-[70%] rotate-3 surface-paper-lilac sm:right-[8px] sm:w-[421px]" />
      <Image
        src="/flower.png"
        alt=""
        width={210}
        height={267}
        loading="eager"
        className={`${sticker} absolute top-[17px] left-[70px] w-[210px] -rotate-8 sm:left-[255px]`}
      />
      <div className="relative max-w-[511px] px-[29px] pt-[36px] pb-[36px] surface-paper">
        <h2 className="text-[28px] leading-10 font-bold sm:text-[30px] sm:leading-[48px]">
          ไม่มีอะไรต้องตรวจ
        </h2>
        <p className="mt-2">
          ยังไม่มีใครรายงานข้อความ เมื่อมีเรื่องใหม่ จะขึ้นที่นี่และเตือนในหน้าแรกของผู้ดูแล
        </p>
      </div>
    </div>
  );
}

export function ReportBoard({ items }: { items: MessageReport[] }) {
  /** The one someone picked. Until then, the oldest that waits. */
  const [picked, setPicked] = useState<{ id: string; open: boolean }>();
  const [asking, setAsking] = useState<ReportReview["decision"] | "forward">();
  const [note, setNote] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [busy, startSaving] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);

  const item =
    items.find(({ id }) => id === picked?.id) ??
    items.find(({ status }) => status === "waiting");

  function choose(id: string) {
    setPicked({ id, open: true });
    setNote(undefined);
    // On a phone it is below the table.
    heading.current?.focus();
  }

  function close() {
    setAsking(undefined);
    setProblem(undefined);
  }

  function decide(
    { id, status }: MessageReport,
    decision: ReportReview["decision"],
  ) {
    setProblem(undefined);
    setNote(undefined);
    startSaving(async () => {
      let refused: string | undefined;
      try {
        refused = await reviewReport({ id, decision });
      } catch {
        refused = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
      }
      // Together with the new list from the server.
      startSaving(() => {
        if (refused) return setProblem(refused);
        setNote(choiceOf(decision, status).done);
        close();
        setPicked(undefined);
      });
    });
  }

  // The button that opened the dialog may be gone by now.
  useEffect(() => {
    if (note) heading.current?.focus();
  }, [note]);

  if (items.length === 0) return <Empty />;
  return (
    <div className="mt-3 grid items-start gap-x-[11px] gap-y-10 sm:-ml-[9px] xl:-mr-1.5 xl:grid-cols-[minmax(0,1fr)_335px]">
      <div className="min-w-0">
        <div className="px-6 pt-3 pb-2 surface-paper sm:px-[15px] sm:pt-2.5 sm:pb-[14px]">
          <table
            aria-label="ข้อความที่ถูกรายงาน"
            className="w-full max-sm:block sm:table-fixed"
          >
            <thead className="text-left max-sm:sr-only">
              <tr className="*:border-b-2 *:border-ink *:pt-[18px] *:pb-2 *:pl-4 *:leading-[26px] *:font-bold">
                <th scope="col" className="w-[42%]">
                  ข้อความ
                </th>
                <th scope="col" className="w-[28%]">
                  เหตุผล
                </th>
                <th scope="col">สถานะ</th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {items.map((row) => (
                <Row
                  key={row.id}
                  item={row}
                  chosen={row.id === picked?.id}
                  onChoose={() => choose(row.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
        <p role="status" className="mt-2 px-2 font-bold empty:hidden">
          {note}
        </p>
      </div>
      <section
        aria-labelledby="report-heading"
        className="relative w-full max-w-[420px] rotate-[0.8deg] px-[38px] pt-[15px] pb-[14px] surface-paper-blush max-xl:mx-auto xl:mt-6"
      >
        <Image
          src="/textures/washi-dot.png"
          alt=""
          width={92}
          height={28}
          className="absolute -top-[26px] left-1/2 h-7 w-[92px] max-w-none -translate-x-1/2 -rotate-3 opacity-94"
        />
        <h2
          ref={heading}
          id="report-heading"
          tabIndex={-1}
          className="text-[21px] leading-8 font-bold outline-none"
        >
          {!item
            ? "ตรวจครบแล้ว"
            : item.status === "waiting"
              ? "กำลังตรวจ"
              : "ตรวจแล้ว"}
        </h2>
        {item ? (
          <Details
            // Also forgets the name of the sender.
            key={`${item.id}-${item.status}`}
            item={item}
            open={picked?.id === item.id && picked.open}
            onOpen={() => setPicked({ id: item.id, open: true })}
            onDecide={setAsking}
            onForward={() => setAsking("forward")}
          />
        ) : (
          <p className="mt-1 pb-3">
            ตอนนี้ไม่ต้องทำอะไร ถ้าอยากเปลี่ยนผล กดข้อความในตาราง
          </p>
        )}
      </section>
      {item && asking === "forward" && <HrDialog onClose={close} />}
      {item && asking && asking !== "forward" && (
        <ConfirmDialog
          decision={asking}
          status={item.status}
          busy={busy}
          problem={problem}
          onConfirm={() => decide(item, asking)}
          onClose={close}
        />
      )}
    </div>
  );
}
