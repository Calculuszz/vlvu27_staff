import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { arrow } from "@/components/ui";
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
        <h1 className="flex flex-col items-center gap-3">
          <Image
            src="/logo.png"
            alt=""
            width={614}
            height={632}
            sizes="300px"
            priority
            className="h-auto w-[min(72vw,300px,40dvh)]"
          />
          <Image
            src="/wordmark.png"
            alt="Vid Luv Vid U 2027"
            width={704}
            height={349}
            sizes="250px"
            priority
            className="h-auto w-[min(64vw,250px,34dvh)]"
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
          className="flex min-h-14 items-center gap-2 self-center"
        >
          <span className="font-head text-[clamp(34px,11vw,46px)] leading-[1.4] outlined-lettering whitespace-nowrap">
            Mental Health
          </span>
          {arrow}
        </Link>
        <Suspense>
          <MoodCheckPrompt />
        </Suspense>
      </main>
    </div>
  );
}
