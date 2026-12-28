"use client";

import * as Sentry from "@sentry/nextjs";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { hrContact } from "@/lib/hr-contact";
import { HelpLine, RetryLabel, StateScreen } from "./state-screen";
import { mainButton, quietButton } from "./ui";

/** Never shows the error itself: it can hold what someone typed. */
export function ErrorScreen({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const inCare = usePathname()?.startsWith("/care");
  // Next.js writes the same code in the server's log.
  const code =
    error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <StateScreen
      picture="broken"
      title="เทปพันกันนิดหน่อย"
      actions={
        <>
          <button
            type="button"
            onClick={() => retry()}
            className={`${mainButton} w-full`}
          >
            <RetryLabel />
          </button>
          {inCare && <HelpLine />}
          {hrContact && (
            <a
              href={hrContact.href}
              className={`${quietButton} mt-1 self-center`}
            >
              ติดต่อ HR
            </a>
          )}
        </>
      }
    >
      เว็บขัดข้อง ไม่ได้เกิดจากคุณ รอสัก 2 ถึง 3 นาที แล้วลองใหม่ ถ้ายังไม่ได้ แจ้ง HR
      {code && (
        <>
          {" "}
          พร้อมรหัส <b>{code}</b>
        </>
      )}
    </StateScreen>
  );
}
