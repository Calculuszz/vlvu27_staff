"use client";

import Image from "next/image";
import { useRef } from "react";
import { Field, plainButton } from "./ui";

const MAX_FOODS = 5;
/** Five of these, with commas between them, fit in the 200 that are allowed. */
const MAX_LENGTH = 36;

const strips = [
  "bg-[url(/textures/strip-lined.png)]",
  "bg-[url(/textures/strip-kraft.png)]",
  "bg-[url(/textures/strip-pink.png)]",
];

/** `text` is what is in the box and has not been added yet. */
export type Foods = { list: string[]; text: string };

/**
 * The list with what is still in the box, or nothing when that is too many. Call
 * it before saving, because people forget to press add for the last one.
 */
export function withTyped({ list, text }: Foods) {
  const typed = text
    .split(/[,，、;]/)
    .map((food) => food.normalize("NFC").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const all = [...new Set([...list, ...typed])];
  return all.length > MAX_FOODS ? undefined : all;
}

/** Up to five favorite foods, added and taken away one at a time. */
export function FoodsField({
  value,
  disabled,
  onChange,
}: {
  value: Foods;
  disabled: boolean;
  onChange: (value: Foods) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const { list, text } = value;
  const all = withTyped(value);

  const focus = () => box.current?.querySelector("input")?.focus();
  const add = () => all && onChange({ list: all, text: "" });

  return (
    <div>
      <div ref={box} className="flex items-start gap-2">
        <Field
          label="เพิ่มทีละอย่าง"
          placeholder="เช่น ชาเย็น"
          value={text}
          maxLength={MAX_LENGTH}
          autoComplete="off"
          readOnly={disabled}
          error={all ? undefined : "ใส่ได้ 5 อย่าง เอาบางอย่างออกก่อน"}
          onChange={(event) => onChange({ list, text: event.target.value })}
          onKeyDown={(event) => {
            // Enter also ends a word in some keyboards.
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            if (!text.trim()) return;
            event.preventDefault();
            add();
          }}
        />
        <button
          type="button"
          disabled={disabled}
          className={`${plainButton} mt-[26px] -mr-0.5 w-28 shrink-0 px-3!`}
          onClick={() => {
            add();
            focus();
          }}
        >
          <Image src="/icons/plus.svg" alt="" width={24} height={24} />
          เพิ่ม
        </button>
      </div>

      <h2 aria-live="polite" className="mt-8 text-[21px] leading-8 font-bold">
        ใส่แล้ว {list.length} จาก {MAX_FOODS}
      </h2>
      {list.length === 0 ? (
        <p>ยังไม่มีเลย เริ่มจากอย่างที่กินได้ทุกวันก่อนก็ได้</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {list.map((food, index) => (
            <li key={food} className="max-w-full">
              <button
                type="button"
                disabled={disabled}
                aria-label={`เอา ${food} ออก`}
                className={`flex min-h-[45px] max-w-full items-center gap-2 bg-size-[100%_100%] py-2 pr-4 pl-[18px] text-left leading-[26px] font-semibold drop-shadow-[0_2px_2px_#3a223047] ${strips[index % strips.length]}`}
                onClick={() => {
                  onChange({ list: list.filter((one) => one !== food), text });
                  // The button that was pressed is gone.
                  focus();
                }}
              >
                <span className="min-w-0 wrap-anywhere">{food}</span>
                <Image
                  src="/icons/plus.svg"
                  alt=""
                  width={16}
                  height={16}
                  className="shrink-0 rotate-45"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
