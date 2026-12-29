import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { arrow, quietButton, sticker } from "@/components/ui";
import { logger } from "@/lib/logger";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { MoodCheckCard } from "./mood-check/card";
import { Hotline } from "./support/ui";
import { CarePage } from "./ui";

export const metadata: Metadata = { title: "Mental Health | Vid Luv Vid U" };

async function CurrentMoodCheck() {
  let survey: Awaited<ReturnType<typeof getCurrentSurvey>>;
  try {
    survey = await getCurrentSurvey();
  } catch (error) {
    unstable_rethrow(error);
    // The rest of the page, with the hotline, must work without this.
    logger.error("mood check card could not load");
    return <MoodCheckCard />;
  }
  return <MoodCheckCard survey={survey} />;
}

function MenuRow({
  href,
  title,
  picture,
  className,
  children,
}: {
  href: string;
  title: React.ReactNode;
  picture: React.ReactNode;
  className: string;
  children: React.ReactNode;
}) {
  const row = `flex min-h-[124px] items-center gap-3 py-4 pr-7 pl-4 ${className}`;
  const content = (
    <>
      <span className="grid w-[88px] shrink-0 place-items-center">
        {picture}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xl leading-[30px] font-bold">{title}</span>
        <span className="block text-[15px] leading-[23px] text-balance">
          {children}
        </span>
      </span>
    </>
  );
  return (
    <li className="-mt-1.5">
      <Link href={href} className={row}>
        {content}
        {arrow}
      </Link>
    </li>
  );
}

const object = "h-auto drop-shadow-[0_5px_4px_#3a223059]";

export default function CareHome() {
  return (
    <CarePage
      title={<span className="font-head font-normal">Mental Health</span>}
      back={{ href: "/", label: "กลับไปหน้าแรก" }}
    >
      <div className="flex items-start justify-between gap-2">
        {/* The label reads as one phrase, without a space at the line break. */}
        <h1
          aria-label="เล่าได้ทุกเรื่อง"
          className="text-[34px] leading-[48px] font-bold max-[360px]:text-[28px]"
        >
          เล่าได้
          <br />
          ทุกเรื่อง
        </h1>
        <Hotline className="-mr-[42px]! max-[360px]:-mr-8! min-[480px]:-mr-2.5!" />
      </div>
      <p className="mt-3">
        ไม่จำเป็นต้องเป็นเรื่องงาน เรื่องเล็กแค่ไหนก็เล่าได้ เลือกแบบที่คุณสบายใจ
      </p>

      <ul className="-mx-2.5 mt-3 flex one-by-one flex-col">
        <li>
          <Suspense fallback={<MoodCheckCard />}>
            <CurrentMoodCheck />
          </Suspense>
        </li>
        <MenuRow
          href="/care/support"
          title={
            <>
              ขอคุยกับ <span className="font-head font-normal">HR</span>
            </>
          }
          className="surface-paper-lilac"
          picture={
            <Image
              src="/headphones.png"
              alt=""
              width={78}
              height={77}
              className={`idle-sway ${sticker} -rotate-6`}
            />
          }
        >
          มีคนรับฟัง และติดต่อกลับใน 2 วันทำการ
        </MenuRow>
        <MenuRow
          href="/care/feedback"
          title="ความเห็นนิรนาม"
          className="surface-paper-teal"
          picture={
            <Image
              src="/mailbox.png"
              alt=""
              width={86}
              height={83}
              className={`idle-sway ${object} -rotate-3`}
            />
          }
        >
          บอกปัญหาได้ โดยไม่มีใครรู้ว่าเป็นคุณ
        </MenuRow>
        <MenuRow
          href="/care/thanks"
          title="ขอบคุณกัน"
          className="surface-paper-blush"
          picture={
            <Image
              src="/envelope.png"
              alt=""
              width={86}
              height={61}
              className={`idle-float ${object} -rotate-6`}
            />
          }
        >
          อ่านคำขอบคุณ หรือส่งให้เพื่อน
        </MenuRow>
        <MenuRow
          href="/care/changes"
          title={
            <span className="font-head font-normal">You Said, We Did</span>
          }
          className="surface-paper"
          picture={
            <Image
              src="/star.png"
              alt=""
              width={66}
              height={66}
              className={`idle-twinkle ${sticker} -rotate-6`}
            />
          }
        >
          HR ฟังแล้วเปลี่ยนอะไรไปบ้าง
        </MenuRow>
      </ul>

      <p className="mt-4 flex items-start gap-3 text-[15px] leading-[24.5px]">
        <Image
          src="/icons/info.svg"
          alt=""
          width={26}
          height={26}
          className="shrink-0"
        />
        หน้านี้มีไว้ให้เช็กใจตัวเองและหาคนคุยด้วย ไม่ใช่ช่องทางฉุกเฉิน และไม่ใช่เครื่องมือวินิจฉัยโรค
      </p>
      <Link
        href="/care/data-questions"
        className={`${quietButton} mt-2 self-center`}
      >
        ถามเรื่องข้อมูลของคุณ และดูคำตอบ
      </Link>
    </CarePage>
  );
}
