"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { useDragAway } from "@/components/drag-away";
import { reminderShown } from "./actions";
import { MoodCheckForm, type MoodCheckFormProps } from "./form";

/** The pop-up over the first page. Closing it any way means "later". */
export function MoodCheckSheet(
  props: Omit<MoodCheckFormProps, "sheet" | "onClose">,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { id } = props;
  useDragAway(dialog);

  useEffect(() => {
    dialog.current?.showModal();
    reminderShown(id).catch(() => {});
  }, [id]);

  return (
    <dialog
      ref={dialog}
      data-system="care"
      aria-label="Mood Check"
      className="mx-auto mt-auto mb-0 max-h-dvh w-full max-w-[480px] opens-as-sheet overflow-y-auto bg-transparent text-ink drop-shadow-[0_-6px_14px_#3a223033] backdrop:bg-[#3a22308c] backdrop:opacity-(--shown,1) sm:mb-auto"
    >
      <div className="h-12 bg-[url(/textures/sheet-top.png)] bg-size-[100%_100%]" />
      <Image
        src="/textures/washi-lilac.png"
        alt=""
        width={92}
        height={28}
        className="absolute top-2.5 left-1/2 -translate-x-1/2 -rotate-3 opacity-94"
      />
      <div className="-mt-1 bg-[#fffdf8] px-5 pb-8">
        <MoodCheckForm
          {...props}
          sheet
          onClose={() => dialog.current?.close()}
        />
      </div>
    </dialog>
  );
}
