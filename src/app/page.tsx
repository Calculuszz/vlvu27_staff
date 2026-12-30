import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Part } from "@/components/part";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowNotice } from "@/components/state-screen";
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
import { Overview, Tag } from "./overview";
import { FirstVisit, TourHint } from "./tour/first-visit";
import { TOUR_COOKIE } from "./tour/seen";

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

const waitingTag = <Bar className="mt-2 h-5 w-[134px]" />;

/** One thing at a time: whoever is new here gets the tour first. */
async function PopUp() {
  if (!(await cookies()).has(TOUR_COOKIE)) return <FirstVisit />;
  return MoodCheckPrompt();
}

export default function Home() {
  return (
    <Overview
      photo={
        <Suspense
          fallback={<Polaroid size="small" letter="" className="rotate-4" />}
        >
          <Photo />
        </Suspense>
      }
      name={
        <Suspense fallback={<Bar className="mt-[9px] h-6 w-[110px]" />}>
          <Part load={Name} />
        </Suspense>
      }
      pager={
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
      }
      reminders={
        <>
          <Suspense fallback={<SlowNotice />}>
            <Part load={SupportReminder} />
          </Suspense>
          <Suspense>
            <Part load={ReportReminder} />
          </Suspense>
          <Suspense>
            <Part load={DeletionReminder} />
          </Suspense>
        </>
      }
      buddyAddress={buddyAddress()}
      buddyTag={
        <Suspense fallback={waitingTag}>
          <Part load={ChatTag} />
        </Suspense>
      }
      careTag={
        <Suspense fallback={waitingTag}>
          <Part load={MoodCheckTag} />
        </Suspense>
      }
      latest={
        <Suspense fallback={<LatestCard title="" when="" />}>
          <Part load={Latest} />
        </Suspense>
      }
    >
      <Suspense>
        <OnlyStaff />
      </Suspense>
      <TourHint />
      <Suspense>
        <Part load={PopUp} />
      </Suspense>
    </Overview>
  );
}
