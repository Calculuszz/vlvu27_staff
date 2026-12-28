import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { logger } from "@/lib/logger";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { MoodCheckCard } from "./mood-check/card";
import { arrow, CarePage, sticker } from "./ui";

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
  /** Leave out while the page does not exist yet. */
  href?: string;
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
      {href ? (
        <Link href={href} className={row}>
          {content}
          {arrow}
        </Link>
      ) : (
        <div className={row}>
          {content}
          <span className="shrink-0 text-sm font-bold">เร็ว ๆ นี้</span>
        </div>
      )}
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
      <h1 className="-mt-4 text-[30px] leading-[44px] font-bold">
        เล่าได้ทุกเรื่อง
      </h1>
      <p>ไม่จำเป็นต้องเป็นเรื่องงาน เรื่องเล็กแค่ไหนก็เล่าได้ เลือกแบบที่คุณสบายใจ</p>

      <ul className="-mx-2.5 mt-3 flex flex-col">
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
              className={`${sticker} -rotate-6`}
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
              className={`${object} -rotate-3`}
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
              className={`${object} -rotate-6`}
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
              className={`${sticker} -rotate-6`}
            />
          }
        >
          HR ฟังแล้วเปลี่ยนอะไรไปบ้าง
        </MenuRow>
      </ul>

      <a href="tel:1323" className="mt-4 flex items-center gap-3 text-[15px]">
        <Image
          src="/icons/phone.svg"
          alt=""
          width={26}
          height={26}
          className="shrink-0"
        />
        <span className="leading-[24.5px]">
          <span className="block text-base font-bold">ไม่ไหวแล้ว โทร 1323</span>
          สายด่วนสุขภาพจิต เพราะที่นี่ไม่ใช่ช่องทางฉุกเฉิน
        </span>
      </a>
      <p className="mt-4 flex items-start gap-3 text-[15px] leading-[24.5px]">
        <Image
          src="/icons/info.svg"
          alt=""
          width={26}
          height={26}
          className="shrink-0"
        />
        หน้านี้มีไว้ให้เช็กใจตัวเองและหาคนคุยด้วย ไม่ใช่เครื่องมือวินิจฉัยโรค
      </p>
    </CarePage>
  );
}
