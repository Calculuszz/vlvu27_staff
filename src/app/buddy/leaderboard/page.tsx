import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { getLeaderboard, getNextMeeting } from "@/lib/leaderboard/data";
import { listChats } from "@/lib/messages/data";
import { PairSwitch } from "../pair-switch";
import { buddyTabs } from "../tabs";
import { NoRanking } from "./none";
import { Ranking } from "./ranking";

export const metadata: Metadata = { title: "อันดับ | Vid Luv Vid U" };

const Around = (props: {
  action?: React.ReactNode;
  children: React.ReactNode;
}) => (
  <BuddyPage
    title="อันดับ"
    back={{ href: "/buddy", label: "กลับไปหน้าแรกของ Buddy–Budder" }}
    tabs={buddyTabs}
    {...props}
  />
);

async function Leaderboard({
  searchParams,
}: Pick<PageProps<"/buddy/leaderboard">, "searchParams">) {
  const { chat: wanted } = await searchParams;
  await requireAlias("/buddy/leaderboard");
  const rows = await getLeaderboard();
  if (rows.length === 0) {
    return (
      <Around>
        <NoRanking meeting={await getNextMeeting()} />
      </Around>
    );
  }
  // Everyone is in two pairs, and each has its own rank.
  const chats = (await listChats()).filter(({ state }) => state !== "ended");
  const chat = chats.find(({ id }) => id === wanted) ?? chats[0];
  return (
    <Around
      action={
        chat &&
        chats.length > 1 && (
          <PairSwitch
            title="ดูอันดับกับใคร"
            page="/buddy/leaderboard"
            chat={chat}
            chats={chats}
          />
        )
      }
    >
      <Ranking rows={rows} myRole={chat?.my_role} />
    </Around>
  );
}

export default function LeaderboardPage({
  searchParams,
}: PageProps<"/buddy/leaderboard">) {
  return (
    <Suspense
      fallback={
        <Around>
          <Loading />
        </Around>
      }
    >
      <Leaderboard searchParams={searchParams} />
    </Suspense>
  );
}
