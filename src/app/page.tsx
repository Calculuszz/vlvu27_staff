import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DeletionReminder } from "./admin/deletion/reminder";
import { SupportReminder } from "./care/admin/support/reminder";
import { MoodCheckPrompt } from "./care/mood-check/prompt";

export default function Home() {
  return (
    <div className="home-gradient">
      {/* For everyone to see. The admin pages check who may open them. */}
      <header className="absolute top-4 right-4">
        {/* Goes to the sign-in page once it exists (VLV-4). */}
        <Link
          href="/care/admin/surveys"
          className="flex min-h-11 items-center px-4 text-sm font-bold surface-label-plain"
        >
          เข้าสู่ระบบแอดมิน
        </Link>
      </header>
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4 py-20">
        <h1 className="self-center">
          <Image
            src="/logo.png"
            alt="Vid Luv Vid U"
            width={614}
            height={632}
            sizes="340px"
            priority
            className="h-auto w-[min(76vw,340px)]"
          />
        </h1>
        <Suspense>
          <SupportReminder />
        </Suspense>
        <Suspense>
          <DeletionReminder />
        </Suspense>
        <Link
          href="/care"
          className="flex min-h-11 items-center self-center font-bold text-navy underline"
        >
          Mental Health
        </Link>
        <Suspense>
          <MoodCheckPrompt />
        </Suspense>
      </main>
    </div>
  );
}
