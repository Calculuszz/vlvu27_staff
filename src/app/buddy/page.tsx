import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { Part } from "@/components/part";
import { RollingPoints } from "@/components/rolling";
import { Bar, Loading, SlowNotice } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile, getMyAlias } from "@/lib/buddy-profile/data";
import { listClips } from "@/lib/clips/data";
import { getLeaderboard } from "@/lib/leaderboard/data";
import { listLetters } from "@/lib/letters/data";
import { logger } from "@/lib/logger";
import { starterOf } from "@/lib/messages/starters";
import { getNextMission, listMyMissions } from "@/lib/missions/data";
import { missionsHref } from "@/lib/missions/mine";
import { listPartners } from "@/lib/partner/data";
import {
  calledPartner,
  opensWith,
  type PartnerProfile,
} from "@/lib/partner/schema";
import { initial } from "@/lib/staff/initial";
import { getMe } from "@/lib/staff/me";
import { dayName, shortDay, today } from "@/lib/support/days";
import { LatestAnnouncement } from "../news/latest";
import { BlankMenu, MyMenu } from "../my-menu";
import { ReportReminder } from "./admin/reports/reminder";
import { GoTo } from "./go-to";
import { MenuRow } from "./menu-row";
import { Confirmed, MissionPaper } from "./mission-paper";
import { RememberOpens } from "./opens";
import { PairCard } from "./pair-card";
import { RevealDoor } from "./reveal/door";
import {
  LoadingWaiting,
  NoPartner,
  NotJoined,
  PairOver,
} from "./partner/waiting";
import { buddyTabs } from "./tabs";
import { Tapes } from "./tapes";
import { ToOther } from "./to-other";

export const metadata: Metadata = { title: "Buddy&Budder | Vid Luv Vid U" };

// Between the ways to the other pair and to the menu it takes two lines.
const name = (
  <span className="font-head text-lg leading-[22px] font-bold whitespace-normal max-[359px]:text-base">
    Buddy
    <wbr />
    &Budder
  </span>
);
const title = <h1 className="flex">{name}</h1>;
const unknown = "ตอนนี้โหลดไม่ได้";

const Reminder = () => (
  <Suspense>
    <Part load={ReportReminder} />
  </Suspense>
);

const loadingMission = (
  <MissionPaper
    tape={{ title: "" }}
    label="ภารกิจสัปดาห์นี้"
    title={<Bar className="mx-auto h-[26px] w-[220px] translate-y-[5px]" />}
    button={{ href: "/buddy/missions", label: "ไปที่ภารกิจ" }}
  >
    <Confirmed who="me">
      <Bar className="h-4 w-[78px]" />
    </Confirmed>
    <Confirmed who="partner">
      <Bar className="h-4 w-[70px]" />
    </Confirmed>
  </MissionPaper>
);

const noMissionKnown = (
  <MissionPaper
    tape={{ title: "" }}
    label="ภารกิจสัปดาห์นี้"
    title={unknown}
    button={{ href: "/buddy/missions", label: "ไปที่ภารกิจ" }}
  >
    <p className="w-full text-center">ลองเปิดหน้านี้ใหม่อีกครั้ง</p>
  </MissionPaper>
);

async function Mission({
  alias,
  partner,
}: {
  alias: string;
  partner: PartnerProfile;
}) {
  const chat = partner.pair_id;
  const open = (await listMyMissions(chat)).filter((one) => one.open);
  const mission = open.find(({ kind }) => kind === "weekly") ?? open[0];
  if (!mission) {
    const next = await getNextMission();
    return (
      <MissionPaper
        tape={{ title: next ? `สัปดาห์ที่ ${next.weekNo}` : "เร็ว ๆ นี้" }}
        label="ตอนนี้ยังไม่ต้องทำอะไร"
        title={
          next
            ? `ภารกิจใหม่มาวัน${dayName(next.startsOn).split(" ")[0]}`
            : "ยังไม่มีภารกิจใหม่"
        }
        button={{
          href: `/buddy/messages?chat=${chat}`,
          label: "ไปคุยกับคู่ก่อน",
        }}
      >
        <p className="w-full text-center">
          {next
            ? `สัปดาห์ที่ ${next.weekNo} เปิด ${shortDay(next.startsOn)}`
            : "มีเมื่อไรจะขึ้นตรงนี้"}
        </p>
      </MissionPaper>
    );
  }
  const special = mission.kind === "special";
  return (
    <MissionPaper
      tape={{
        title: special ? "ภารกิจพิเศษ" : `สัปดาห์ที่ ${mission.weekNo}`,
        me: { letter: initial(alias), on: mission.byMe },
        partner: {
          letter: initial(calledPartner(partner)),
          on: mission.byPartner,
        },
      }}
      label={`${special ? "ภารกิจพิเศษ" : "ภารกิจสัปดาห์นี้"} ${
        mission.done ? "สำเร็จแล้ว" : `ถึง ${shortDay(mission.endsOn)}`
      }`}
      title={mission.title}
      button={{
        href: missionsHref({ chat, mission: mission.id }),
        label: "ไปที่ภารกิจ",
      }}
    >
      <Confirmed who="me" confirmed={mission.byMe}>
        {mission.byMe ? "ยืนยันแล้ว" : "รอคุณยืนยัน"}
      </Confirmed>
      <Confirmed who="partner" confirmed={mission.byPartner}>
        {mission.byPartner ? "ยืนยันแล้ว" : "รอคู่ยืนยัน"}
      </Confirmed>
    </MissionPaper>
  );
}

const aboutLetters = "เขียนและเปิดอ่านจดหมาย";

/** Of both partners, like the page with the letters. */
async function NewLetters() {
  const waiting = (await listLetters()).filter(
    ({ is_open, status }) => is_open === false && status === "shown",
  ).length;
  return waiting > 0 ? `มาใหม่ ${waiting} ฉบับ ยังไม่ได้เปิด` : aboutLetters;
}

function RankRow({
  chat,
  rank,
  children,
}: {
  chat?: string;
  rank?: number;
  children?: React.ReactNode;
}) {
  return (
    <MenuRow
      href={`/buddy/leaderboard${chat ? (`?chat=${chat}` as const) : ""}`}
      picture="star"
      title={
        <>อันดับ {rank && <span className="font-head font-bold">{rank}</span>}</>
      }
    >
      {children}
    </MenuRow>
  );
}

/** As published last, so it agrees with the page it leads to. */
async function Rank({ pair_id, my_role }: PartnerProfile) {
  const mine = (await getLeaderboard()).find((row) => row.my_role === my_role);
  return (
    <RankRow chat={pair_id} rank={mine?.rank}>
      {mine ? (
        <>
          คู่ของคุณมี <RollingPoints value={mine.score} name={`rank ${pair_id}`} />{" "}
          คะแนน
        </>
      ) : (
        "ยังไม่มีอันดับ"
      )}
    </RankRow>
  );
}

/** The three ways on. Only their names while the page is loading. */
function Menu({
  loaded,
}: {
  loaded?: { partner?: PartnerProfile; starter: string };
}) {
  const partner = loaded?.partner;
  const chat = partner?.pair_id;
  const plainRank = <RankRow chat={chat}>ดูคะแนนของคู่คุณ</RankRow>;
  return (
    <nav
      aria-label="ทำอะไรกับคู่ได้บ้าง"
      className="-mx-2 mt-[11.7px] flex flex-col *:not-first:-mt-0.5"
    >
      <MenuRow
        href="/buddy/messages/letters"
        picture="envelope"
        title="จดหมายลับ"
      >
        {loaded && (
          <Suspense>
            <Part load={NewLetters} failed={aboutLetters} />
          </Suspense>
        )}
      </MenuRow>
      <MenuRow
        href={`/buddy/messages${chat ? (`?chat=${chat}` as const) : ""}`}
        picture="plane"
        title="แชทกับคู่"
      >
        {loaded && `ชวนคุย: ${loaded.starter}`}
      </MenuRow>
      {partner ? (
        <Suspense fallback={<RankRow chat={chat} />}>
          <Part load={() => Rank(partner)} failed={plainRank} />
        </Suspense>
      ) : loaded ? (
        plainRank
      ) : (
        <RankRow />
      )}
    </nav>
  );
}

/** Nothing while there is no clip to watch. */
async function Tok({ chat }: { chat?: string }) {
  if ((await listClips()).length === 0) return null;
  return (
    <div className="-mx-2 -mt-0.5">
      <MenuRow
        href={`/buddy/tok${chat ? (`?chat=${chat}` as const) : ""}`}
        picture="tok"
        title={<span className="font-head font-bold">Vid Love Tok</span>}
      >
        คลิปที่ทีมเลือกมาให้ดู
      </MenuRow>
    </div>
  );
}

const Latest = () => LatestAnnouncement({ pager: false });

const TapesOf = async ({ chat }: { chat: string }) => (
  <Tapes missions={await listMyMissions(chat)} next={await getNextMission()} />
);

/** Next to each other on a tablet on its side. */
const columns =
  "flex flex-col *:flex *:min-w-0 *:flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-14";

// Two pages in one, of which globals.css shows the one that is coming.
const loading = (
  <BuddyPage
    title={title}
    action={<BlankMenu />}
    tabs={
      <div data-loading="home" className="contents">
        {buddyTabs}
      </div>
    }
    waiting
    wide
  >
    <div data-loading="unknown" className="contents">
      <Loading />
    </div>
    <div data-loading="waiting" className="contents">
      <LoadingWaiting />
    </div>
    <div data-loading="home" className={columns}>
      <div>
        {" "}
        <PairCard name={<Bar className="my-1 h-[22px] w-28" />} />
        {loadingMission}
        <SlowNotice />
      </div>
      <div>
        {" "}
        <Menu />
      </div>
    </div>{" "}
  </BuddyPage>
);

/** Empty when they could not be loaded, which is not the same as nobody. */
async function partnersIfKnown() {
  try {
    return await listPartners();
  } catch (error) {
    unstable_rethrow(error);
    logger.error("the partners could not load");
    return undefined;
  }
}

/** What the page says while there is nobody to do anything with. */
async function Waiting({
  alias,
  partner,
}: {
  alias: string;
  partner?: PartnerProfile;
}) {
  const me = { alias, photo: (await getMyBuddyProfile())?.photo };
  if (!partner) return <NoPartner me={me} />;
  if (partner.state === "left")
    return <PairOver me={me} chat={partner.pair_id} />;
  return <NotJoined me={me} chat={partner.pair_id} />;
}

export async function Home({
  searchParams,
}: Pick<PageProps<"/buddy">, "searchParams">) {
  // The role of the visitor in the pair, as on the page about the partner.
  const { as } = await searchParams;
  const alias = await getMyAlias("/buddy");
  if (!alias)
    return (
      <BuddyPage title={title} waiting>
        <RememberOpens />
        <GoTo href="/buddy/setup?next=%2Fbuddy" />
      </BuddyPage>
    );
  const partners = await partnersIfKnown();
  const account = (await getMe())?.account;
  const partner =
    partners?.find(({ my_role }) => my_role === as) ??
    partners?.find(({ state }) => state === "ready") ??
    partners?.[0];
  const other = partners?.find((one) => one !== partner);
  const action = (
    <>
      {other && <ToOther page="/buddy" other={other} />}
      <MyMenu />
    </>
  );

  if (partners && partner?.state !== "ready") {
    return (
      <BuddyPage
        // The paper has the heading of this page.
        title={name}
        action={action}
      >
        <RememberOpens opens={opensWith(partners)} />
        <Reminder />
        <Waiting alias={alias} partner={partner} />
      </BuddyPage>
    );
  }
  const chat = partner?.pair_id;
  return (
    <BuddyPage title={title} action={action} tabs={buddyTabs} wide>
      {partners && <RememberOpens opens="home" />}
      <div className={columns}>
        <div>
          <PairCard
            alias={alias}
            partner={partner}
            several={Boolean(other)}
            name={partner ? undefined : unknown}
          />
          <Reminder />
          {partners && account && (
            <RevealDoor partners={partners} account={account} />
          )}
          {partner ? (
            <Suspense fallback={loadingMission}>
              <Part
                load={() => Mission({ alias, partner })}
                failed={noMissionKnown}
              />
            </Suspense>
          ) : (
            noMissionKnown
          )}
        </div>
        <div>
          <Menu loaded={{ partner, starter: starterOf(today()) }} />
          {/* Together, and at the end, so that nothing moves when they appear. */}
          <Suspense>
            <Part load={() => Tok({ chat })} />
            {chat && <Part load={() => TapesOf({ chat })} />}
            {/* Not in the design, so it comes after everything that is. */}
            <section aria-label="ประกาศ" className="-mx-2 mt-3">
              <Part load={Latest} />
            </section>
          </Suspense>
        </div>
      </div>
    </BuddyPage>
  );
}

export default function BuddyHomePage({ searchParams }: PageProps<"/buddy">) {
  return (
    <Suspense fallback={loading}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}
