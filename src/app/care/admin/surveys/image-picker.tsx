"use client";

import Image from "next/image";
import { useState } from "react";
import { env } from "@/env";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "survey-images";
const MAX_BYTES = 2 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/** Where the browser loads an option's picture from. */
export function imageUrl(image: string) {
  return image.startsWith("battery-")
    ? `/batteries/${image}.png`
    : `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${image}`;
}

/** Uploads a picture as soon as it is chosen and reports its file name. */
export function ImagePicker({
  name,
  image,
  error,
  onChange,
}: {
  name: string;
  image: string;
  error?: string;
  onChange: (image: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string>();
  const message = uploadError ?? error;

  async function upload(file: File) {
    const extension = extensions[file.type];
    if (!extension) return setUploadError("ใช้ได้เฉพาะไฟล์ PNG, JPG หรือ WebP");
    if (file.size > MAX_BYTES) return setUploadError("รูปต้องไม่เกิน 2 MB");

    setUploadError(undefined);
    setUploading(true);
    const path = `${crypto.randomUUID()}.${extension}`;
    const result = await createClient()
      .storage.from(BUCKET)
      .upload(path, file, { contentType: file.type });
    setUploading(false);
    if (result.error) setUploadError("อัปโหลดรูปไม่สำเร็จ ลองอีกครั้ง");
    else onChange(path);
  }

  return (
    <div className="flex shrink-0 flex-col gap-1">
      <label className="relative grid size-24 cursor-pointer place-items-center overflow-hidden rounded-control border border-dashed border-line-strong bg-surface text-center text-sm leading-5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy">
        {image && !uploading ? (
          <Image
            src={imageUrl(image)}
            alt=""
            fill
            unoptimized
            className="object-contain p-1"
          />
        ) : (
          <span>{uploading ? "กำลังอัปโหลด…" : "เลือกรูป"}</span>
        )}
        <input
          type="file"
          accept={Object.keys(extensions).join(",")}
          aria-label={image ? `เปลี่ยนรูปของ${name}` : `เลือกรูปของ${name}`}
          aria-invalid={Boolean(message)}
          disabled={uploading}
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {message && (
        <p role="alert" className="max-w-24 text-sm leading-5 text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
