"use client";

import { useId, useLayoutEffect, useRef } from "react";

/** Paper that slides over the bottom of a page. Closing it is up to the page. */
export function Sheet({
  title,
  locked = false,
  onClose,
  children,
}: {
  title: string;
  /** While something is being sent, closing would hide whether it worked. */
  locked?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const sheet = dialog.current;
    if (sheet && !sheet.open) sheet.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      className="mx-auto mt-auto mb-0 max-h-dvh w-full max-w-[480px] opens-as-sheet overflow-y-auto bg-transparent text-ink drop-shadow-[0_-6px_14px_#3a223033] backdrop:bg-[#3a22308c] sm:mb-auto"
      onCancel={(event) => {
        if (locked) event.preventDefault();
      }}
      onClose={onClose}
    >
      <div className="h-12 bg-[url(/textures/sheet-top.png)] bg-size-[100%_100%]" />
      <div className="-mt-1 bg-[#fffdf8] px-5 pb-6">
        <h2 id={id} className="text-[25px] leading-[38px] font-bold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
