import Link from "next/link";
import { Suspense } from "react";
import { SupportReminder } from "./care/admin/support/reminder";
import { MoodCheckPrompt } from "./care/mood-check/prompt";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-4">
      <h1 className="font-head text-[38px] leading-[54px]">Vid Luv Vid U</h1>
      <p className="text-ink-muted">โปรเจกต์พร้อมเริ่มพัฒนาแล้ว</p>
      <Suspense>
        <SupportReminder />
      </Suspense>
      <Link
        href="/care/mood-check"
        className="flex min-h-11 items-center self-start font-bold text-navy underline"
      >
        Mood Check
      </Link>
      <Link
        href="/care/feedback"
        className="flex min-h-11 items-center self-start font-bold text-navy underline"
      >
        ความเห็นนิรนาม
      </Link>
      <Link
        href="/care/support"
        className="flex min-h-11 items-center self-start font-bold text-navy underline"
      >
        ขอคุยกับ HR
      </Link>
      <Suspense>
        <MoodCheckPrompt />
      </Suspense>
    </main>
  );
}
