import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage, plainButton } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { listChats } from "@/lib/messages/data";
import { partnerName } from "@/lib/messages/schema";
import { getNextMission, listMyMissions } from "@/lib/missions/data";
import { mainMission, missionState } from "@/lib/missions/mine";
import { initial } from "@/lib/staff/initial";
import { MarkRead } from "../../notifications/mark-read";
import { buddyTabs } from "../tabs";
import { MissionCard } from "./card";
import { Mission } from "./mission";
import { NoMission } from "./none";
import { PairSwitch } from "../pair-switch";
import { PastMissions } from "./past";

export const metadata: Metadata = { title: "ภารกิจ | Vid Luv Vid U" };

const Around = (props: {
  action?: React.ReactNode;
  waiting?: boolean;
  children: React.ReactNode;
}) => (
  <BuddyPage
    title="ภารกิจ"
    back={{ href: "/buddy", label: "กลับไปหน้าแรกของ Buddy&Budder" }}
    tabs={buddyTabs}
    {...props}
  />
);

async function Missions({
  searchParams,
}: Pick<PageProps<"/buddy/missions">, "searchParams">) {
  const { chat: wantedChat, mission: wanted } = await searchParams;
  const alias = await requireAlias("/buddy/missions");
  // Everyone is in two pairs, and each does the missions for itself.
  const chats = (await listChats()).filter(({ state }) => state === "open");
  // An old link, or none. The database checks the ID again.
  const chat = chats.find(({ id }) => id === wantedChat) ?? chats[0];
  const [missions, next] = await Promise.all([
    listMyMissions(chat?.id),
    getNextMission(),
  ]);

  const main = mainMission(
    missions,
    typeof wanted === "string" ? wanted : undefined,
  );
  const state = main && missionState(main, Boolean(chat));
  const rest = missions.filter((mission) => mission !== main);
  return (
    <Around
      action={
        chat &&
        chats.length > 1 && (
          <PairSwitch
            chat={chat}
            chats={chats}
            title="ดูภารกิจกับใคร"
            page="/buddy/missions"
          />
        )
      }
    >
      <MarkRead ids={missions.filter(({ open }) => open).map(({ id }) => id)} />
      {main && state ? (
        <Mission
          key={`${chat?.id} ${main.id}`}
          mission={main}
          state={state}
          chat={chat?.id}
          letters={{
            me: initial(alias),
            partner: chat ? initial(partnerName(chat)) : "?",
          }}
        />
      ) : (
        <NoMission next={next} />
      )}
      {rest
        .filter(({ open }) => open)
        .map((mission) => (
          <MissionCard
            key={mission.id}
            mission={mission}
            chat={chat?.id}
            tone={state === "done" ? "lilac" : "sun"}
          />
        ))}
      {!main && chat && (
        <Link
          href={`/buddy/messages?chat=${chat.id}`}
          className={`${plainButton} mt-[5px]`}
        >
          ไปคุยกับคู่ก่อน
        </Link>
      )}
      <PastMissions
        missions={rest.filter(({ open }) => !open)}
        chat={chat?.id}
      />
    </Around>
  );
}

export default function MissionsPage({
  searchParams,
}: PageProps<"/buddy/missions">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Missions searchParams={searchParams} />
    </Suspense>
  );
}
