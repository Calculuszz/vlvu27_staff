"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { preload } from "react-dom";
import { Developing } from "@/components/developing";
import { TicketPaper } from "@/components/ticket";
import { focusRing, sticker } from "@/components/ui";
import { MAX_FILE_BYTES } from "@/lib/buddy-profile/schema";
import { redrawPicture } from "@/lib/thanks/picture";

/** Large enough for the largest frame on a sharp screen. */
const MAX_SIDE = 480;

function FileInput({
  disabled,
  onChoose,
}: {
  disabled: boolean;
  onChoose: (file: File) => void;
}) {
  return (
    <input
      type="file"
      accept="image/jpeg,image/png"
      disabled={disabled}
      className="sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        // So the same file can be chosen again.
        event.target.value = "";
        if (file) onChoose(file);
      }}
    />
  );
}

/** The ticket of the visitor, with their alias. Pressing the frame chooses a photo. */
export function PhotoPicker({
  photo,
  alias,
  disabled,
  onChange,
  onStuck,
}: {
  /** A JPEG in base64. */
  photo: string | null;
  alias: string;
  disabled: boolean;
  onChange: (photo: string | null) => void;
  /** Whether a photo is being read, or could not be used. */
  onStuck: (stuck: boolean) => void;
}) {
  const [problem, setProblem] = useState<string>();
  const [reading, startReading] = useTransition();
  /** Came out of the camera on this page, so it still has to show up. */
  const [taken, setTaken] = useState(false);
  const off = disabled || reading;

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/image-broken.svg", { as: "image" });

  function choose(file: File) {
    setProblem(undefined);
    onStuck(true);
    if (file.size > MAX_FILE_BYTES) {
      setProblem("รูปนี้ใหญ่เกินไป");
      return;
    }
    startReading(async () => {
      try {
        const redrawn = await redrawPicture(file, MAX_SIDE);
        startReading(() => {
          onChange(redrawn);
          setTaken(true);
          onStuck(false);
        });
      } catch {
        startReading(() => setProblem("เปิดรูปนี้ไม่ได้"));
      }
    });
  }

  return (
    <>
      <div className="relative -mx-2 mt-3.5 px-6 py-[15px]">
        <TicketPaper className="bg-[#e6705a]" />
        <div className="relative flex min-h-[184px] bg-[#fffbef]">
          <label
            className={`relative grid w-[130px] shrink-0 place-items-center bg-[#f3c453] creased text-center font-bold max-[350px]:w-[108px] ${focusRing} ${off ? "" : "cursor-pointer"}`}
          >
            <span className="sr-only">{photo ? "เปลี่ยนรูป" : "แปะรูปคุณ"}</span>
            {photo && !problem ? (
              <Developing key={photo} on={taken}>
                <Image
                  src={`data:image/jpeg;base64,${photo}`}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover"
                />
              </Developing>
            ) : (
              <span
                aria-hidden
                className="absolute inset-3 flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-ink"
              >
                <Image
                  src={
                    problem ? "/icons/image-broken.svg" : "/icons/camera.svg"
                  }
                  alt=""
                  width={40}
                  height={40}
                />
                {reading ? "กำลังเตรียมรูป…" : !problem && "แปะรูปคุณ"}
              </span>
            )}
            <FileInput disabled={off} onChoose={choose} />
          </label>
          <div className="flex min-w-0 flex-1 flex-col items-start px-4 py-[11px] max-[350px]:px-3">
            <p className="text-sm leading-[22px] text-ink-muted">ชื่อในวงการ</p>
            <p
              className={`line-clamp-2 min-h-8 font-head text-[22px] leading-8 font-bold wrap-anywhere ${alias ? "" : "text-ink-muted"}`}
            >
              {alias || "ยังไม่ได้ตั้ง"}
            </p>
            {photo && !problem ? (
              <button
                type="button"
                disabled={off}
                className="relative text-sm leading-[22px] underline after:absolute after:-inset-x-2 after:-inset-y-2.5"
                onClick={() => onChange(null)}
              >
                เอารูปออก
              </button>
            ) : (
              <p className="text-sm leading-[22px] text-ink-muted">
                รูปอย่าให้เห็นหน้า ข้ามได้
              </p>
            )}
            <p className="mt-auto pt-1 text-[15px] leading-[23px]">
              <span className="inline-block">ใช้แทนชื่อจริงทั้งเว็บ</span>{" "}
              <span className="inline-block">จนถึงวันเฉลย</span>
            </p>
          </div>
        </div>
        <Image
          src="/heart.png"
          alt=""
          width={46}
          height={43}
          loading="eager"
          className={`absolute -top-4 right-2 idle-beat rotate-12 ${sticker}`}
        />
      </div>

      <div role="alert" className="mt-[12.8px] -mb-[4.8px] empty:hidden">
        {problem && (
          <div className="flex gap-1.5 text-[15px] leading-[23px]">
            <Image
              src="/icons/warning.svg"
              alt=""
              width={20}
              height={20}
              className="mt-px size-5 shrink-0"
            />
            <div className="font-semibold">
              <p className="font-medium text-danger">
                <b>{problem}</b> ใช้ไฟล์ JPG หรือ PNG ไม่เกิน 5 MB
              </p>
              <label
                className={`cursor-pointer rounded-[3px] underline ${focusRing}`}
              >
                เลือกรูปใหม่
                <FileInput disabled={off} onChoose={choose} />
              </label>
              <button
                type="button"
                className="ml-4 underline"
                onClick={() => {
                  setProblem(undefined);
                  onStuck(false);
                }}
              >
                {photo ? "ใช้รูปเดิม" : "ไม่ใส่รูป"}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
