"use client";

import { useEffect, useRef } from "react";
import { signedInChannel } from "@/lib/staff/messages";
import { GoogleButton } from "./sign-in";
import { quietButton } from "./ui";

/**
 * Over a form whose session ended while someone was writing. Signing in happens
 * in another tab, so what they wrote stays here and is not stored anywhere.
 */
export function SessionExpired({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
    const channel = new BroadcastChannel(signedInChannel);
    channel.onmessage = () => dialog.current?.close();
    return () => channel.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="session-expired"
      onClose={onClose}
      className="mx-auto mt-auto mb-0 max-h-dvh w-full max-w-[480px] opens-as-sheet overflow-y-auto bg-transparent text-ink drop-shadow-[0_-6px_7px_#3a223033] backdrop:bg-[#3a223080] sm:mb-auto"
    >
      <div className="h-12 bg-[url(/textures/sheet-top.png)] bg-size-[100%_100%]" />
      <div className="-mt-1 flex flex-col bg-[#fffdf8] px-5 pb-6">
        <h2
          id="session-expired"
          className="text-[25px] leading-[38px] font-bold"
        >
          เข้าสู่ระบบอีกครั้ง
        </h2>
        <p className="mt-3">
          ไม่ได้ใช้งานนาน ระบบเลยออกให้เพื่อความปลอดภัย{" "}
          <span className="inline-block">ที่เขียนค้างไว้ยังอยู่ และจะพากลับมาหน้านี้</span>
        </p>
        <GoogleButton next="/signed-in" target="_blank" className="mt-[11px]" />
        {/* A full page load, so nothing that was written stays behind. */}
        <a href="/login" className={`${quietButton} mt-2 self-center`}>
          ออกจากเว็บ
        </a>
      </div>
    </dialog>
  );
}
