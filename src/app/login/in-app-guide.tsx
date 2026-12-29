"use client";

import Image from "next/image";
import { useState } from "react";
import { Scene, sceneObject, scenePaper } from "@/components/scene";
import { mainButton, plainButton } from "@/components/ui";

const collage = (
  <>
    <div className="absolute top-[37.7px] left-[161.9px] h-[224.6px] w-[296.1px] rotate-6 surface-paper-teal" />
    <Image
      src="/envelope-open.png"
      alt=""
      width={238}
      height={247}
      loading="eager"
      className={`idle-float ${sceneObject} top-10 left-7 h-[247.1px] w-[238px] -rotate-7`}
    />
    <Image
      src="/arrow.png"
      alt=""
      width={104}
      height={87}
      loading="eager"
      className="absolute top-[66px] left-[252px] h-[87px] w-[104px] max-w-none -rotate-34 drop-shadow-[0_2px_2px_#3a223047]"
    />
  </>
);

/** Google does not let people sign in from inside another app. */
export function InAppGuide({
  page,
  link,
}: {
  page: string;
  /** Opens the page in a normal browser. Some apps have no such link. */
  link: string | null;
}) {
  const [copied, setCopied] = useState<"done" | "by-hand">();

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + page);
      setCopied("done");
    } catch {
      // Some of these browsers do not allow it.
      setCopied("by-hand");
    }
  }

  const copyButton = (
    <button
      type="button"
      className={`${link ? plainButton : mainButton} w-full`}
      onClick={copy}
    >
      <Image src="/icons/copy.svg" alt="" width={24} height={24} />
      คัดลอกลิงก์
    </button>
  );

  return (
    <Scene
      picture={collage}
      pictureClassName="h-[292.1px]"
      actions={
        <>
          <div role="status" className="mb-2 w-full text-center empty:hidden">
            {copied === "done" && "คัดลอกแล้ว เปิด Chrome หรือ Safari แล้ววางได้เลย"}
            {copied === "by-hand" && (
              <label>
                คัดลอกให้ไม่ได้ กดค้างที่ลิงก์นี้เพื่อคัดลอกเอง
                <input
                  readOnly
                  value={location.origin + page}
                  className="min-h-[54px] w-full surface-outline bg-surface px-3.5 outline-none"
                  onFocus={(event) => event.target.select()}
                />
              </label>
            )}
          </div>
          <div className="flex w-full flex-col gap-2 pb-9">
            {link && (
              <a href={link} className={mainButton}>
                <Image
                  src="/icons/open-external.svg"
                  alt=""
                  width={24}
                  height={24}
                />
                เปิดในเบราว์เซอร์
              </a>
            )}
            {copyButton}
          </div>
        </>
      }
    >
      <div className={`${scenePaper} min-h-[254.9px] pt-[25.3px] pb-6`}>
        <h1 className="text-[27px] leading-[39px] font-bold">
          เปิดในเบราว์เซอร์ก่อน
        </h1>
        <p className="mt-[7.4px]">
          Google ไม่ให้เข้าสู่ระบบจากในแอปอื่น เช่น LINE หรือ Instagram
        </p>
        <ol className="mt-3 -ml-1 flex list-none flex-col gap-1 pl-[26px] *:relative *:before:absolute *:before:-left-[26px] *:before:content-[counter(list-item)_'.']">
          {link ? (
            <>
              <li>กดปุ่มด้านล่าง</li>
              <li>ถ้าไม่เปิดให้ คัดลอกลิงก์ไปวางใน Chrome หรือ Safari</li>
            </>
          ) : (
            <>
              <li>กดคัดลอกลิงก์ด้านล่าง</li>
              <li>เปิด Safari หรือ Chrome แล้ววางลิงก์</li>
            </>
          )}
        </ol>
      </div>
    </Scene>
  );
}
