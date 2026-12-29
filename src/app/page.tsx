import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { OfflineStrip } from "@/components/offline-strip";
import { Part } from "@/components/part";
import { Leaving } from "@/components/leaving";
import { heart, smile } from "@/components/pixel-art";
import { Polaroid } from "@/components/polaroid";
import { Bar, Cassette, SlowNotice } from "@/components/state-screen";
import { Paper } from "@/components/ui";
import { getMyAlias, getMyPhoto } from "@/lib/buddy-profile/data";
import { listChats } from "@/lib/messages/data";
import { initial } from "@/lib/staff/initial";
import { requireStaff } from "@/lib/staff/current";
import { getMe } from "@/lib/staff/me";
import { getCurrentSurvey } from "@/lib/surveys/mood-check";
import { DeletionReminder } from "./admin/deletion/reminder";
import { ReportReminder } from "./buddy/admin/reports/reminder";
import { SupportReminder } from "./care/admin/support/reminder";
import { MoodCheckPrompt } from "./care/mood-check/prompt";
import { LatestAnnouncement, NextEvent } from "./news/latest";
import { LatestCard } from "./news/latest-card";
import { Pager } from "./news/parts";
import { SystemTicket } from "./system-ticket";

/** Nothing here waits for this, because the page itself shows nothing private. */
async function OnlyStaff() {
  await requireStaff("/");
  return null;
}

async function nickname() {
  return (await getMe())?.info?.nickname ?? "";
}

async function Name() {
  return <span className="min-w-0 break-words">{await nickname()}</span>;
}

async function Photo() {
  const picture = getMyPhoto();
  let name = "";
  try {
    name = await nickname();
  } catch (error) {
    unstable_rethrow(error);
  }
  return (
    <Polaroid
      size="small"
      letter={initial(name)}
      picture={await picture}
      className="rotate-4"
    />
  );
}

/** Must not say that there is no event when that is not known. */
const noPager = (
  <Pager size="overview" label="กิจกรรม onsite" title="ตอนนี้โหลดไม่ได้">
    ลองเปิดหน้านี้ใหม่อีกครั้ง
  </Pager>
);

const Latest = () => LatestAnnouncement({ pager: true });

async function ChatTag() {
  const chats = await listChats();
  if (!chats.some(({ state }) => state === "open")) return null;
  return <Tag className="surface-slip-lilac">แชทกับคู่เปิดแล้ว</Tag>;
}

/** Without an alias, /buddy would only pass people on to the page to choose one. */
async function buddyAddress() {
  const alias = await getMyAlias("/");
  return alias ? undefined : "/buddy/setup?next=%2Fbuddy";
}

async function MoodCheckTag() {
  const survey = await getCurrentSurvey();
  if (!survey || survey === "signed-out") return null;
  if (survey.answered)
    return <Tag className="text-ok surface-slip-mist">รอบนี้เช็กอินแล้ว</Tag>;
  if (survey.status !== "open") return null;
  return (
    <Tag className="text-ok surface-slip-mist">เช็กอินได้ถึง{survey.weekday}</Tag>
  );
}

function Tag({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`-ml-[5px] inline-block px-3.5 py-2 text-sm leading-[22px] font-bold ${className}`}
    >
      {children}
    </span>
  );
}

const object = "absolute h-auto max-w-none drop-shadow-[0_3px_3px_#3a223059]";

export default function Home() {
  return (
    <Leaving>
      <Paper system="main">
        <Suspense>
          <OnlyStaff />
        </Suspense>
        <div className="overflow-x-clip">
          <div className="relative mx-auto max-w-[480px] px-6 pb-9">
            <div className="absolute top-[28px] left-[calc(50%-13px)] h-[213px] w-[272px] rotate-[2.5deg] surface-paper-sun" />

            <header className="relative -mx-6 h-[68px]">
              <div className="absolute inset-x-[-16.5px] -top-[29.6px] h-[107px] surface-paper min-[480px]:inset-x-[calc(240px-50vw-16px)]" />
              <Image
                src="/logo.png"
                alt="Vid Luv Vid U 2027"
                width={57}
                height={59}
                priority
                className="absolute top-[5px] left-[17px] h-auto w-[57px] -rotate-4 drop-shadow-[0_2px_2px_#3a223047]"
              />
              <Link
                href="/profile"
                aria-label="โปรไฟล์ของฉัน"
                className="absolute top-1 right-[17px]"
              >
                <Suspense
                  fallback={
                    <Polaroid size="small" letter="" className="rotate-4" />
                  }
                >
                  <Photo />
                </Suspense>
              </Link>
            </header>
            <div className="-mx-6">
              <OfflineStrip />
            </div>
            <main className="relative motion-safe:animate-page-in">
              <h1 className="mt-[11.4px] flex min-h-[42px] items-start gap-[0.3em] text-[28px] leading-[42px] font-bold">
                สวัสดี
                <Suspense fallback={<Bar className="mt-[9px] h-6 w-[110px]" />}>
                  <Part load={Name} />
                </Suspense>
              </h1>

              <section
                aria-label="กิจกรรม onsite"
                className="-mx-2 mt-[12.6px] motion-safe:animate-card-in"
              >
                <Suspense
                  fallback={
                    <Pager
                      size="overview"
                      label={<Bar className="h-4 w-[110px]" />}
                      title={<Bar className="my-2 h-6 w-[160px]" />}
                    />
                  }
                >
                  <Part load={NextEvent} failed={noPager} />
                </Suspense>
              </section>

              <Suspense fallback={<SlowNotice />}>
                <Part load={SupportReminder} />
              </Suspense>
              <Suspense>
                <Part load={ReportReminder} />
              </Suspense>
              <Suspense>
                <Part load={DeletionReminder} />
              </Suspense>

              <h2 className="mt-[5px] text-[25px] leading-[38px] font-bold">
                วันนี้เข้าอะไรดี
              </h2>
              <div className="-mx-2 mt-[10px] flex one-by-one flex-col gap-[10.5px]">
                <SystemTicket
                  href="/buddy"
                  better={buddyAddress()}
                  name={["Buddy", "&Budder"]}
                  about="คุยและทำภารกิจกับคู่"
                  tag={
                    <Suspense fallback={<Bar className="mt-2 h-5 w-[134px]" />}>
                      <Part load={ChatTag} />
                    </Suspense>
                  }
                  paper="bg-[#e6705a]"
                  frame="bg-[#bcdad5]"
                  pixels={heart}
                  picture={
                    <>
                      <Image
                        src="/envelope.png"
                        alt=""
                        width={96}
                        height={68}
                        loading="eager"
                        className={`idle-float ${object} top-[70px] left-[30px] w-24 rotate-9`}
                      />
                      <Cassette
                        empty
                        className="absolute! top-[92px] -left-1.5 w-[118px] -rotate-7"
                      />
                    </>
                  }
                />
                <SystemTicket
                  href="/care"
                  name={["Mental", "Health"]}
                  about="เช็กอินใจ คุยกับ HR"
                  tag={
                    <Suspense fallback={<Bar className="mt-2 h-5 w-[134px]" />}>
                      <Part load={MoodCheckTag} />
                    </Suspense>
                  }
                  paper="bg-[#5fa39f]"
                  frame="bg-[#f3c453]"
                  pixels={smile}
                  picture={
                    <Image
                      src="/mailbox.png"
                      alt=""
                      width={102}
                      height={99}
                      loading="eager"
                      className={`idle-sway ${object} top-[70px] left-2.5 w-[102px] -rotate-3`}
                    />
                  }
                />
              </div>

              <section
                aria-label="ประกาศล่าสุด"
                className="mt-[-2px] -mr-[4.8px] -ml-[4.8px] [animation-delay:0.5s] motion-safe:animate-card-in"
              >
                <Suspense fallback={<LatestCard title="" when="" />}>
                  <Part load={Latest} />
                </Suspense>
              </section>
            </main>

            <Suspense>
              <Part load={MoodCheckPrompt} />
            </Suspense>
          </div>
        </div>
      </Paper>
    </Leaving>
  );
}
