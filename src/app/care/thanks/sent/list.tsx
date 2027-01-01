"use client";

import { useRef, useState, useTransition } from "react";
import { ErrorText, plainButton, quietButton } from "@/components/ui";
import { shortDay } from "@/lib/support/days";
import { forgetThanks, useKeptThanks } from "@/lib/thanks/kept";
import { nameSome } from "@/lib/thanks/receivers";
import type { SentThanks as Signed } from "@/lib/thanks/schema";
import { takeBackThanks, takeBackUnnamedThanks } from "../actions";
import { Attached } from "../attached";

function Card({
  to,
  day,
  message,
  takeBack,
  onGone,
  children,
}: {
  to: string;
  day: string;
  message: string;
  /** Returns an error message to show, or nothing when it worked. */
  takeBack: () => Promise<string | undefined>;
  onGone: () => void;
  children?: React.ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [busy, startTaking] = useTransition();

  function confirm() {
    startTaking(async () => {
      let refused: string | undefined;
      try {
        refused = await takeBack();
      } catch {
        refused = "เน็ตหลุดระหว่างดึงกลับ ลองอีกครั้ง";
      }
      startTaking(() => {
        setProblem(refused);
        if (!refused) onGone();
      });
    });
  }

  return (
    <li className="px-[25px] py-5 surface-paper">
      <p className="text-[15px] leading-6">
        <b>ถึง {to}</b> · {shortDay(day)}
      </p>
      {message && (
        <p className="font-hand text-[19px] leading-[31px] wrap-anywhere whitespace-pre-line">
          {message}
        </p>
      )}
      {children}
      {asking ? (
        <div className="mt-2">
          <p>ดึงกลับแล้วคนรับทุกคนจะไม่เห็นข้อความนี้อีก และกู้คืนไม่ได้</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              ref={(button) => button?.focus()}
              type="button"
              disabled={busy}
              className={plainButton}
              onClick={confirm}
            >
              {busy ? "กำลังดึงกลับ…" : "ดึงกลับเลย"}
            </button>
            <button
              type="button"
              disabled={busy}
              className={quietButton}
              onClick={() => {
                setProblem(undefined);
                setAsking(false);
              }}
            >
              ไม่ดึงแล้ว
            </button>
          </div>
        </div>
      ) : (
        <div>
          <button
            type="button"
            aria-label={`ดึงกลับ ข้อความถึง ${to}`}
            className={`${quietButton} -ml-3`}
            onClick={() => setAsking(true)}
          >
            ดึงกลับ
          </button>
        </div>
      )}
      <div role="alert" className="mt-1 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
    </li>
  );
}

function Section({
  title,
  note,
  empty,
  children,
}: {
  title: string;
  note: string;
  empty: boolean;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-[21px] leading-8 font-bold">{title}</h2>
      <p className="text-[15px] leading-6">{note}</p>
      {empty ? (
        <p className="mt-3">ยังไม่มีข้อความ</p>
      ) : (
        <ul className="-mx-2.5 mt-3 flex flex-col gap-3.5">{children}</ul>
      )}
    </section>
  );
}

export function SentThanks({
  account,
  signed,
}: {
  account: string;
  signed: Signed[];
}) {
  const kept = useKeptThanks(account);
  const [note, setNote] = useState<string>();
  const top = useRef<HTMLDivElement>(null);

  function gone() {
    setNote("ดึงข้อความกลับแล้ว");
    // The button that was pressed is gone by now.
    top.current?.focus();
  }

  return (
    <div className="flex flex-col gap-8">
      <div ref={top} tabIndex={-1} className="outline-none">
        <h1 className="sr-only">ข้อความที่คุณส่ง</h1>
        <p role="status" className="font-bold empty:hidden">
          {note}
        </p>
      </div>
      <Section
        title="ลงชื่อ"
        note="ดึงกลับได้จากทุกเครื่องที่คุณเข้าสู่ระบบ"
        empty={signed.length === 0}
      >
        {signed.map((item) => (
          <Card
            key={item.id}
            to={nameSome(item.to_names, item.receivers)}
            day={item.sent_on}
            message={item.message}
            takeBack={() => takeBackThanks(item.id)}
            onGone={gone}
          >
            <Attached {...item} />
          </Card>
        ))}
      </Section>
      {kept && (
        <Section
          title="ไม่ระบุชื่อ"
          note="รายการนี้จำไว้ในเบราว์เซอร์นี้เท่านั้น ระบบไม่รู้ว่าเป็นของคุณ ถ้าเปลี่ยนเครื่องหรือล้างข้อมูลเบราว์เซอร์ จะดึงกลับไม่ได้"
          empty={kept.length === 0}
        >
          {kept.map((item) => (
            <Card
              key={item.id}
              to={item.to}
              day={item.sent_on}
              message={item.message}
              takeBack={() =>
                takeBackUnnamedThanks({ id: item.id, key: item.key })
              }
              onGone={() => {
                forgetThanks(account, item.id);
                gone();
              }}
            >
              {(item.picture || item.song) && (
                <p className="text-[15px] leading-6">
                  แนบ
                  {[item.picture && "รูป", item.song && "เพลง"]
                    .filter(Boolean)
                    .join("และ")}
                </p>
              )}
            </Card>
          ))}
        </Section>
      )}
    </div>
  );
}
