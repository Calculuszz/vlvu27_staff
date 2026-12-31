"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useNotifications } from "@/lib/notifications/store";
import { closeMenu, openMenu, useMenuOpen } from "./open-menu";

const badge =
  "min-w-[22px] rounded-full bg-danger px-[5px] text-center font-head text-sm leading-[22px] font-bold text-white";
const row = "flex min-h-[50px] items-center justify-between font-bold";

/** The photo of the visitor, with how much is new, and the menu behind it. */
export function ProfileMenu({
  className,
  children,
}: {
  /** Where it is, and how much room it takes. */
  className: string;
  /** The photo. */
  children: React.ReactNode;
}) {
  const open = useMenuOpen();
  const menu = useId();
  const all = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const count =
    useNotifications()?.items.filter(({ is_unread }) => is_unread).length ?? 0;

  useEffect(() => {
    if (!open) return;
    const outside = ({ target }: Event) => {
      if (target instanceof Node && !all.current?.contains(target)) closeMenu();
    };
    const escape = ({ key }: KeyboardEvent) => {
      if (key !== "Escape") return;
      closeMenu();
      button.current?.focus();
    };
    addEventListener("pointerdown", outside);
    addEventListener("focusin", outside);
    addEventListener("keydown", escape);
    return () => {
      removeEventListener("pointerdown", outside);
      removeEventListener("focusin", outside);
      removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={all} className={className}>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={menu}
        className="relative block"
        data-menu
        onClick={(event) => {
          // Tells early-press.tsx that this was heard.
          event.preventDefault();
          if (open) closeMenu();
          else openMenu();
        }}
      >
        <span className="sr-only">
          เมนูของฉัน{count > 0 && ` มีแจ้งเตือนใหม่ ${count} เรื่อง`}
        </span>
        {children}
        {count > 0 && (
          <span
            aria-hidden="true"
            className={`absolute -top-1 -left-2.5 outline-2 outline-[#fffbef] ${badge}`}
          >
            {count}
          </span>
        )}
      </button>
      <ul
        id={menu}
        hidden={!open}
        className="absolute! top-[88px] right-0 w-[214px] px-[18px] pt-2 pb-3 text-[17px] leading-[26px] surface-paper motion-safe:animate-fade-in"
      >
        <li>
          <Link href="/notifications" className={row} onClick={closeMenu}>
            แจ้งเตือน{" "}
            {count > 0 && (
              <span className={badge}>
                {count} <span className="sr-only">เรื่องใหม่</span>
              </span>
            )}
          </Link>
        </li>
        <li className="border-t-2 border-dashed border-[#d9c6be]">
          <Link href="/profile" className={row} onClick={closeMenu}>
            โปรไฟล์ของฉัน
          </Link>
        </li>
      </ul>
    </div>
  );
}
