"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/dialog";
import { ErrorText, mainButton, plainButton } from "@/components/ui";
import { names, type PreviewRow, TOP } from "@/lib/leaderboard/schema";
import { previewLeaderboard, publishLeaderboard } from "./actions";

const offline = "เชื่อมต่อไม่ได้ ลองอีกครั้ง";

/** Publishes a new ranking after a meeting, once the admin has seen it. */
export function RankingUpdate({
  last,
}: {
  /** The day of the ranking that Staff see now. */
  last?: string;
}) {
  const [preview, setPreview] = useState<PreviewRow[]>();
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, startWork] = useTransition();

  function open() {
    setProblem(undefined);
    setDone(false);
    startWork(async () => {
      const result = await previewLeaderboard().catch(() => ({
        error: offline,
      }));
      startWork(() => {
        if ("error" in result) setProblem(result.error);
        else setPreview(result.rows);
      });
    });
  }

  function publish() {
    setProblem(undefined);
    startWork(async () => {
      const refused = await publishLeaderboard().catch(() => offline);
      startWork(() => {
        setProblem(refused);
        if (refused) return;
        setPreview(undefined);
        setDone(true);
      });
    });
  }

  const alert = (
    <div role="alert" className="mt-3 flex empty:hidden">
      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  );
  return (
    <section className="mt-9 border-t-2 border-[#e3c4c2] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-[21px] leading-8 font-bold">อันดับที่ Staff เห็น</h2>
          <p>
            {last ? `อัปเดตล่าสุด ${last}` : "ยังไม่เคยอัปเดต"} กดหลังประชุมสามัญทุกครั้ง
            อันดับไม่เปลี่ยนเอง
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          className={plainButton}
          onClick={open}
        >
          {busy && !preview ? "กำลังคิดคะแนน…" : "อัปเดตอันดับ"}
        </button>
      </div>
      {!preview && alert}
      <div
        role="status"
        className="mt-3 rounded-control bg-ok-soft px-4 py-3 font-bold text-ok empty:hidden"
      >
        {done && "อัปเดตอันดับแล้ว"}
      </div>
      {preview && (
        <Dialog
          title="อัปเดตอันดับตามนี้ไหม"
          busy={busy}
          onClose={() => setPreview(undefined)}
          onSubmit={publish}
        >
          <p className="mt-1">
            มีคะแนนแล้ว {preview.length} คู่ Staff จะเห็น {TOP} อันดับแรก
            และอันดับของคู่ตัวเอง
          </p>
          <ol
            tabIndex={0}
            aria-label={`${TOP} อันดับแรก`}
            className="mt-3 max-h-[45dvh] overflow-y-auto"
          >
            {preview
              .filter(({ rank }) => rank <= TOP)
              .map((row, index) => (
                <li
                  key={index}
                  className="flex gap-3 border-t border-line py-2 leading-6"
                >
                  <b className="w-7 shrink-0 text-center">{row.rank}</b>
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {names(row).join(" กับ ")}
                  </span>
                  <span className="shrink-0">{row.score} คะแนน</span>
                </li>
              ))}
          </ol>
          {alert}
          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              autoFocus
              disabled={busy}
              className={plainButton}
              onClick={() => setPreview(undefined)}
            >
              ยกเลิก
            </button>
            <button type="submit" disabled={busy} className={mainButton}>
              {busy ? "กำลังอัปเดต…" : "ยืนยันอัปเดต"}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
