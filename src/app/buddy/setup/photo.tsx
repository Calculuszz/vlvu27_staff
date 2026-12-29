"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { preload } from "react-dom";
import { Polaroid } from "@/components/polaroid";
import { focusRing } from "@/components/ui";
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

/** The frame next to what an alias is for. Pressing the frame chooses a photo. */
export function PhotoPicker({
  photo,
  caption,
  disabled,
  onChange,
  onStuck,
}: {
  /** A JPEG in base64. */
  photo: string | null;
  caption: string;
  disabled: boolean;
  onChange: (photo: string | null) => void;
  /** Whether a photo is being read, or could not be used. */
  onStuck: (stuck: boolean) => void;
}) {
  const [problem, setProblem] = useState<string>();
  const [reading, startReading] = useTransition();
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
          onStuck(false);
        });
      } catch {
        startReading(() => setProblem("เปิดรูปนี้ไม่ได้"));
      }
    });
  }

  return (
    <>
      <div className="relative mt-[14.1px] h-[190px]">
        <div className="absolute top-[14.9px] -right-11 left-[54px] h-[164px] rotate-3 surface-paper-coral min-[480px]:right-[calc(216px-50vw)]" />
        <label
          className={`absolute top-0 left-0 -rotate-4 rounded-[3px] ${focusRing} ${off ? "" : "cursor-pointer"}`}
        >
          <span className="sr-only">{photo ? "เปลี่ยนรูป" : "แปะรูปคุณ"}</span>
          <Polaroid
            size="frame"
            tone="sun"
            picture={
              photo && !problem ? `data:image/jpeg;base64,${photo}` : undefined
            }
            caption={caption}
            letter={
              problem ? (
                <Image
                  src="/icons/image-broken.svg"
                  alt=""
                  width={44}
                  height={44}
                  className="mt-[22px]"
                />
              ) : reading ? (
                "กำลังเตรียมรูป…"
              ) : (
                "แปะรูปคุณ"
              )
            }
          />
          <FileInput disabled={off} onChoose={choose} />
        </label>
        <div className="absolute top-[60px] -right-2 left-[172px] leading-[25px] font-semibold max-[380px]:text-sm">
          <p>
            <span className="inline-block">ใช้ชื่อในวงการแทนชื่อจริง</span>{" "}
            <span className="inline-block">ทั้งเว็บ จนถึงวันเฉลย</span>
          </p>
          {photo && !problem ? (
            <button
              type="button"
              disabled={off}
              className="text-sm leading-[22px] underline"
              onClick={() => onChange(null)}
            >
              เอารูปออก
            </button>
          ) : (
            <p className="text-sm leading-[22px] font-medium">
              รูปอย่าให้เห็นหน้า ข้ามได้
            </p>
          )}
        </div>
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
