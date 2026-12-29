"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SessionExpired } from "@/components/session-expired";
import { ErrorText, mainButton } from "@/components/ui";
import { signedOut } from "@/lib/staff/messages";
import { openLetter } from "./actions";
import { letterComesOut } from "./coming-out";

/**
 * Opens an envelope and then shows the letter. Only pressing it opens one:
 * Next.js may load the page of a letter before anyone wants to read it.
 */
export function OpenButton({
  id,
  className = "",
}: {
  id: string;
  className?: string;
}) {
  const router = useRouter();
  const [problem, setProblem] = useState<string>();
  const [opening, startOpening] = useTransition();

  function open() {
    startOpening(async () => {
      let refused: string | undefined;
      try {
        refused = await openLetter(id);
      } catch {
        refused = "เน็ตหลุด ลองอีกครั้ง";
      }
      startOpening(() => {
        setProblem(refused);
        if (refused) return;
        letterComesOut(id);
        router.push(`/buddy/messages/letters/${id}`);
        // Does something when this already is the page of the letter.
        router.refresh();
      });
    });
  }

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <button
        type="button"
        disabled={opening}
        className={`${mainButton} w-full`}
        onClick={open}
      >
        {opening ? "กำลังเปิด…" : "เปิดซอง"}
      </button>
      <div role="alert" className="flex empty:hidden">
        {problem && problem !== signedOut && <ErrorText>{problem}</ErrorText>}
      </div>
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </div>
  );
}
