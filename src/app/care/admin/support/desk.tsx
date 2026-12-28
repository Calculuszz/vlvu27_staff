"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import type { DeskRequest, SupportView } from "@/lib/support/desk";
import { type SupportStep, topics } from "@/lib/support/schema";
import { quietButton } from "../../ui";
import { ErrorText, plainButton, Tag } from "../surveys/ui";
import { moveRequest, openContact, type OpenedContact } from "./actions";

const contactNames = { line: "LINE ID", instagram: "ชื่อ IG" };
const openNames = { line: "เปิดดู LINE ID", instagram: "เปิดดูชื่อ IG" };
const topicName = (id: DeskRequest["topic"]) =>
  topics.find((topic) => topic.id === id)?.label;
const statusTags = {
  waiting: { tone: "danger", label: "ยังไม่ติดต่อ" },
  caring: { tone: "busy", label: "กำลังดูแล" },
  closed: { tone: "ok", label: "ปิดเรื่องแล้ว" },
} as const;

function explain(request: DeskRequest) {
  const topic = `คำขอเรื่อง${topicName(request.topic)}`;
  if (request.status === "closed") {
    return `ปิดเรื่องแล้ว ครบกำหนดลบ ${request.deleted}`;
  }
  if (request.status === "caring") {
    return `ติดต่อแล้ว ${request.contacted} ดูแลเสร็จเมื่อไรค่อยปิดเรื่อง`;
  }
  return request.overdue
    ? `${topic}เกิน 2 วันทำการแล้ว ระบบขึ้นเตือนคนสำรองให้แล้ว`
    : `${topic}ต้องติดต่อภายใน${request.due}`;
}

const cell =
  "sm:border-b sm:border-line sm:py-3 sm:pr-3 sm:align-top sm:first:pl-3";

function Row({
  request,
  chosen,
  busy,
  onChoose,
  onOpen,
}: {
  request: DeskRequest;
  chosen: boolean;
  busy: boolean;
  onChoose: () => void;
  onOpen: () => void;
}) {
  const { tone, label } = statusTags[request.status];
  return (
    <tr className="max-sm:grid max-sm:grid-cols-[1fr_auto] max-sm:gap-x-3 max-sm:border-b max-sm:border-line max-sm:py-3 max-sm:last:border-0 sm:last:*:border-0">
      <th scope="row" className={`${cell} text-left font-normal`}>
        <button
          type="button"
          aria-pressed={chosen}
          className="min-h-11 text-left font-bold underline decoration-line-strong underline-offset-4 aria-pressed:decoration-ink aria-pressed:decoration-2"
          onClick={onChoose}
        >
          {topicName(request.topic)}
        </button>
      </th>
      <td className={`${cell} max-sm:col-span-2 max-sm:row-start-3`}>
        {request.status === "closed" ? (
          <span className="flex min-h-11 items-center">
            ครบกำหนดลบ {request.deleted}
          </span>
        ) : (
          <button
            type="button"
            disabled={busy}
            className={`${quietButton} -ml-3 gap-2 text-left`}
            onClick={onOpen}
          >
            <Image src="/icons/eye.svg" alt="" width={24} height={24} />
            {openNames[request.channel]}
          </button>
        )}
        {request.changed && (
          <p className="text-sm leading-[22px] text-danger">
            ผู้ขอแก้ข้อมูลหลังเปิดดูล่าสุด
          </p>
        )}
      </td>
      <td
        className={`${cell} max-sm:col-span-2 max-sm:row-start-2 sm:pt-[21px]!`}
      >
        {request.contacted ? (
          `ติดต่อแล้ว ${request.contacted}`
        ) : request.overdue ? (
          <>
            <span className="font-bold text-danger">{request.due}</span>
            <span className="block text-sm leading-[22px] text-ink-muted">
              ขึ้นเตือนคนสำรองแล้ว
            </span>
          </>
        ) : (
          <>
            <span className="sm:hidden">ติดต่อภายใน </span>
            {request.due}
          </>
        )}
      </td>
      <td
        className={`${cell} wrap-anywhere max-sm:col-span-2 max-sm:row-start-4 sm:pt-[21px]!`}
      >
        <span className="sm:hidden">ผู้รับผิดชอบ </span>
        {request.handler ?? "ยังไม่มี"}
      </td>
      <td className={`${cell} max-sm:col-start-2 max-sm:row-start-1`}>
        <Tag tone={tone}>{label}</Tag>
      </td>
    </tr>
  );
}

function Contact({ channel, contact, details }: OpenedContact) {
  const box = useRef<HTMLDivElement>(null);
  // It opens below the table, so bring it into view.
  useEffect(() => box.current?.focus(), []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="group"
      aria-label={contactNames[channel]}
      className="mt-3 px-[18px] py-3 wrap-anywhere surface-paper outline-none"
    >
      <p className="text-sm leading-[22px]">{contactNames[channel]}</p>
      <p className="text-lg font-bold select-all">{contact}</p>
      {details && <p className="mt-1 whitespace-pre-line">{details}</p>}
    </div>
  );
}

function Steps({
  request,
  busy,
  onStep,
}: {
  request: DeskRequest;
  busy: boolean;
  onStep: (step: SupportStep["step"]) => void;
}) {
  const [closing, setClosing] = useState(false);
  const button = `${plainButton} mt-3 w-full`;

  if (request.status === "closed") return null;
  if (request.status === "waiting") {
    return request.mine ? (
      <button
        type="button"
        disabled={busy}
        className={button}
        onClick={() => onStep("contacted")}
      >
        ติดต่อแล้ว
      </button>
    ) : (
      <button
        type="button"
        disabled={busy}
        className={button}
        onClick={() => onStep("take")}
      >
        รับเรื่องนี้
      </button>
    );
  }
  return closing ? (
    <>
      <p className="mt-3">ปิดแล้วเปิดกลับมาไม่ได้ และจะดูช่องทางติดต่อไม่ได้อีก</p>
      <button
        type="button"
        autoFocus
        disabled={busy}
        className={button}
        onClick={() => setClosing(false)}
      >
        ยังไม่ปิด
      </button>
      <button
        type="button"
        disabled={busy}
        className={quietButton}
        onClick={() => onStep("close")}
      >
        ยืนยันปิดเรื่อง
      </button>
    </>
  ) : (
    <>
      <button
        type="button"
        disabled={busy}
        className={button}
        onClick={() => setClosing(true)}
      >
        ปิดเรื่อง
      </button>
      <button
        type="button"
        disabled={busy}
        className={quietButton}
        onClick={() => onStep("waiting")}
      >
        กดผิด ยังไม่ได้ติดต่อ
      </button>
    </>
  );
}

function Views({ views }: { views: SupportView[] }) {
  return (
    <section className="px-6 py-5 surface-paper">
      <h2 className="text-[21px] leading-8 font-bold">ใครเปิดดูบ้าง</h2>
      {views.length === 0 ? (
        <p className="mt-2">ยังไม่มีใครเปิดดูช่องทางติดต่อ</p>
      ) : (
        <ul
          tabIndex={0}
          aria-label="ใครเปิดดูบ้าง"
          className="mt-2 max-h-64 list-disc overflow-y-auto pl-5 wrap-anywhere outline-navy focus-visible:outline-2"
        >
          {views.map(({ id, viewer, channel, at }) => (
            <li key={id}>
              {viewer} {openNames[channel]} {at}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SupportDesk({
  requests,
  views,
}: {
  requests: DeskRequest[];
  views: SupportView[];
}) {
  const [chosenId, setChosenId] = useState<string>();
  const [contact, setContact] = useState<OpenedContact & { id: string }>();
  const [problem, setProblem] = useState<string>();
  const [busy, startWork] = useTransition();
  // Next.js keeps this page alive after leaving it. Coming back must not show a
  // contact without recording it again.
  useEffect(() => () => setContact(undefined), []);

  // The list puts what is most urgent first.
  const first = requests.find(({ status }) => status === "waiting");
  const chosen = requests.find(({ id }) => id === chosenId) ?? first;

  function choose(id: string) {
    setChosenId(id);
    setProblem(undefined);
    if (contact?.id !== id) setContact(undefined);
  }

  function work(run: () => Promise<string | undefined>) {
    startWork(async () => {
      let refused: string | undefined;
      try {
        refused = await run();
      } catch {
        refused = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";
      }
      // Together with the new data from the server.
      startWork(() => setProblem(refused));
    });
  }

  function open(id: string) {
    choose(id);
    setContact(undefined);
    work(async () => {
      const result = await openContact(id);
      if ("problem" in result) return result.problem;
      startWork(() => setContact({ id, ...result.found }));
    });
  }

  function step(request: DeskRequest, next: SupportStep["step"]) {
    // Keeps this request in view when it is no longer the most urgent one.
    setChosenId(request.id);
    work(async () => {
      const refused = await moveRequest({ id: request.id, step: next });
      if (!refused && next === "close") startWork(() => setContact(undefined));
      return refused;
    });
  }

  return (
    <>
      {requests.length === 0 ? (
        <p className="mt-5 max-w-3xl p-7 surface-paper">
          ยังไม่มีคำขอ เมื่อมีคนขอคุยกับ HR เรื่องจะขึ้นที่นี่
        </p>
      ) : (
        <div className="mt-5 px-4 py-3 surface-paper">
          <table className="w-full max-sm:block">
            <thead className="text-left max-sm:sr-only">
              <tr className="*:border-b-2 *:border-ink *:py-3 *:pr-3 *:font-bold *:first:pl-3">
                <th scope="col">หัวข้อ</th>
                <th scope="col">ช่องทางติดต่อ</th>
                <th scope="col">ติดต่อภายใน</th>
                <th scope="col">ผู้รับผิดชอบ</th>
                <th scope="col">สถานะ</th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {requests.map((request) => (
                <Row
                  key={request.id}
                  request={request}
                  chosen={request.id === chosenId}
                  busy={busy}
                  onChoose={() => choose(request.id)}
                  onOpen={() => open(request.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-7 grid items-start gap-x-12 gap-y-6 md:grid-cols-2">
        <section
          aria-label="จัดการคำขอ"
          // Not tilted: Chrome then leaves out the text of buttons that appear later.
          className="px-6 py-6 surface-paper-sun"
        >
          {chosen ? (
            <>
              <h2 className="text-[21px] leading-8 font-bold">
                {chosen.id === chosenId
                  ? `เรื่อง${topicName(chosen.topic)}`
                  : "เรื่องที่ควรทำก่อน"}
              </h2>
              <p className="mt-1">{explain(chosen)}</p>
              {contact?.id === chosen.id && chosen.status !== "closed" && (
                <Contact {...contact} />
              )}
              <Steps
                key={`${chosen.id}-${chosen.status}`}
                request={chosen}
                busy={busy}
                onStep={(next) => step(chosen, next)}
              />
            </>
          ) : (
            <>
              <h2 className="text-[21px] leading-8 font-bold">ไม่มีเรื่องรอติดต่อ</h2>
              {requests.length > 0 && (
                <p className="mt-1">กดหัวข้อในตารางเพื่อจัดการเรื่องนั้น</p>
              )}
            </>
          )}
          <div role="alert" className="mt-2 flex empty:hidden">
            {problem && <ErrorText>{problem}</ErrorText>}
          </div>
        </section>
        <Views views={views} />
      </div>
    </>
  );
}
