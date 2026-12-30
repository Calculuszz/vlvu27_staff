"use client";

import Image from "next/image";
import { Polaroid } from "@/components/polaroid";
import { BuddyPage, Paper } from "@/components/ui";
import { dayOf } from "@/lib/messages/time";
import { missionState } from "@/lib/missions/mine";
import { initial } from "@/lib/staff/initial";
import { MenuRow } from "../buddy/menu-row";
import { Bubbles } from "../buddy/messages/bubbles";
import { Composer } from "../buddy/messages/composer";
import { MessagesFrame } from "../buddy/messages/frame";
import { Confirmed, MissionPaper } from "../buddy/mission-paper";
import { Mission } from "../buddy/missions/mission";
import { buddyTabsAt } from "../buddy/tabs";
import { CareHomeView } from "../care/home";
import { MoodCheckCard } from "../care/mood-check/card";
import { LatestCard } from "../news/latest-card";
import { Pager } from "../news/parts";
import { Overview, Tag } from "../overview";
import {
  sampleMessages,
  sampleMission,
  samplePartner,
  sentMessage,
} from "./examples";

// The real parts of each page, with examples in them.

const nothing = () => {};
const partner = samplePartner.alias ?? "";
const lettersOf = (alias: string) => ({
  me: initial(alias),
  partner: initial(partner),
});

export function HomeScreen({ name, photo }: { name: string; photo?: string }) {
  return (
    <Overview
      photo={
        <Polaroid
          size="small"
          letter={initial(name)}
          picture={photo}
          className="rotate-4"
        />
      }
      name={<span className="min-w-0 break-words">{name}</span>}
      pager={
        <Pager size="overview" label="กิจกรรม onsite ครั้งหน้า" title="ประชุมสามัญ">
          พุธ 13 ม.ค. เวลา 17.00 น.
        </Pager>
      }
      buddyTag={<Tag className="surface-slip-lilac">แชทกับคู่เปิดแล้ว</Tag>}
      careTag={<Tag className="text-ok surface-slip-mist">เช็กอินได้ถึงวันศุกร์</Tag>}
      latest={
        <LatestCard
          href="/news"
          title="ภารกิจสัปดาห์ใหม่มาแล้ว"
          when="วันนี้ 09.00 น."
        />
      }
    />
  );
}

export function BuddyScreen({
  alias,
  pair,
}: {
  alias: string;
  pair: React.ReactNode;
}) {
  const letters = lettersOf(alias);
  return (
    <BuddyPage
      title={<span className="font-head font-bold">Buddy&Budder</span>}
      tabs={buddyTabsAt("/buddy")}
    >
      {pair}
      <MissionPaper
        tape={{
          title: "สัปดาห์ที่ 3",
          me: { letter: letters.me },
          partner: { letter: letters.partner, on: true },
        }}
        label="ภารกิจสัปดาห์นี้"
        title={sampleMission.title}
        button={{ href: "/buddy/missions", label: "ไปที่ภารกิจ" }}
      >
        <Confirmed who="me">รอคุณยืนยัน</Confirmed>
        <Confirmed who="partner" confirmed>
          ยืนยันแล้ว
        </Confirmed>
      </MissionPaper>
      <div className="-mx-2 mt-[11.7px]">
        <MenuRow
          href="/buddy/messages/letters"
          picture="envelope"
          title="จดหมายลับ"
        >
          มาใหม่ 1 ฉบับ ยังไม่ได้เปิด
        </MenuRow>
      </div>
    </BuddyPage>
  );
}

export function ChatScreen({ draft, sent }: { draft: string; sent?: string }) {
  const messages = sent
    ? [...sampleMessages, sentMessage(sent)]
    : sampleMessages;
  const last = sampleMessages.at(-1)!.sent_at;
  return (
    <Paper system="buddy">
      <MessagesFrame
        current="chat"
        title={partner}
        action={
          <span className="grid size-11 place-items-center">
            <Image src="/icons/flag-large.svg" alt="" width={24} height={24} />
          </span>
        }
        tabs={buddyTabsAt("/buddy/messages")}
      >
        <div className="flex min-h-0 flex-1 flex-col-reverse overflow-hidden px-3.5 pt-4 pb-[18px]">
          <ul className="flex flex-col gap-1.5">
            <Bubbles
              messages={messages}
              today={dayOf(last)}
              partner={partner}
              chat={samplePartner.pair_id}
              openedWith={last}
            />
          </ul>
        </div>
        <Composer draft={draft} onDraft={nothing} onSend={nothing} />
      </MessagesFrame>
    </Paper>
  );
}

export function MissionScreen({
  alias,
  done,
}: {
  alias: string;
  done: boolean;
}) {
  const mission = done ? { ...sampleMission, byMe: true, done } : sampleMission;
  return (
    <BuddyPage title="ภารกิจ" tabs={buddyTabsAt("/buddy/missions")}>
      <Mission
        mission={mission}
        state={missionState(mission, true)}
        letters={lettersOf(alias)}
      />
    </BuddyPage>
  );
}

export const careScreen = (
  <Paper system="care">
    <CareHomeView moodCheck={<MoodCheckCard />} />
  </Paper>
);
