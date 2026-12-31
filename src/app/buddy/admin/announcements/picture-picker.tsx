"use client";

import Image from "next/image";
import { useState } from "react";
import { Developing } from "@/components/developing";
import { ErrorText, focusRing, quietButton } from "@/components/ui";
import { BUCKET, pictureUrl } from "@/lib/announcements/picture-url";
import { createClient } from "@/lib/supabase/client";
import { redrawPicture } from "@/lib/thanks/picture";

/** Uploads the picture of an event once it is chosen, and reports its name. */
export function PicturePicker({
  picture,
  disabled,
  uploading,
  onUploading,
  onChange,
}: {
  picture: string | null;
  disabled: boolean;
  uploading: boolean;
  /** Nothing may be saved meanwhile, or the picture would miss it. */
  onUploading: (uploading: boolean) => void;
  onChange: (picture: string | null) => void;
}) {
  const [problem, setProblem] = useState<string>();
  /** Chosen on this page, so it still has to show up. */
  const [taken, setTaken] = useState(false);

  async function upload(file: File) {
    setProblem(undefined);
    onUploading(true);
    try {
      const bytes = atob(await redrawPicture(file));
      const name = `${crypto.randomUUID()}.jpg`;
      const { error } = await createClient()
        .storage.from(BUCKET)
        .upload(
          name,
          Uint8Array.from(bytes, (byte) => byte.charCodeAt(0)),
          { contentType: "image/jpeg" },
        );
      if (error) setProblem("อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง");
      else {
        setTaken(true);
        onChange(name);
      }
    } catch {
      setProblem("เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG");
    }
    onUploading(false);
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <label
        className={`relative grid h-[198px] w-[258px] -rotate-3 place-items-center surface-paper ${focusRing} ${disabled || uploading ? "opacity-60" : "cursor-pointer"}`}
      >
        <span className="relative grid h-[148.5px] w-[198px] place-items-center overflow-hidden bg-ci-lilac font-semibold">
          {uploading ? "กำลังอัปโหลด…" : "รูปกิจกรรม"}
          {picture && !uploading && (
            <Developing key={picture} on={taken}>
              <Image
                src={pictureUrl(picture)}
                alt=""
                fill
                unoptimized
                className="object-cover"
              />
            </Developing>
          )}
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={picture ? "เปลี่ยนรูปกิจกรรม" : "เลือกรูปกิจกรรม"}
          disabled={disabled || uploading}
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      <div role="alert" className="empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      {picture && !uploading && (
        <button
          type="button"
          disabled={disabled}
          className={quietButton}
          onClick={() => onChange(null)}
        >
          เอารูปออก
        </button>
      )}
    </div>
  );
}
