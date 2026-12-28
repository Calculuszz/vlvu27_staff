import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { DeletionReminder } from "./admin/deletion/reminder";
import { SupportReminder } from "./care/admin/support/reminder";
import { MoodCheckPrompt } from "./care/mood-check/prompt";

export default function Home() {
  return (
    <div className="home-gradient">
      <header className="absolute inset-x-4 top-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Image
            src="/logo-kws.png"
            alt="กวศ."
            width={30}
            height={44}
            className="h-11 w-auto"
          />
          <Image
            src="/logo-smo.png"
            alt="SMO VIDYA CHULA"
            width={49}
            height={44}
            className="h-11 w-auto"
          />
        </div>
        {/* For everyone to see. The admin pages check who may open them. It goes
            to the sign-in page once that exists (VLV-4). */}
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
