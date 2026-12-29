import type { Metadata } from "next";
import { Suspense } from "react";
import { Part } from "@/components/part";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { getLeaderboard, getNextMeeting } from "@/lib/leaderboard/data";
import { listChats } from "@/lib/messages/data";
import { getMyProgress } from "@/lib/missions/data";
import { PairSwitch } from "../pair-switch";
import { buddyTabs } from "../tabs";
import { NoRanking } from "./none";
import { Progress } from "./progress";
import { Ranking } from "./ranking";

export const metadata: Metadata = { title: "อันดับ | Vid Luv Vid U" };

const Around = (props: {
  action?: React.ReactNode;
  waiting?: boolean;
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
  const [rows, all] = await Promise.all([getLeaderboard(), listChats()]);
  // Everyone is in two pairs, and each has its own rank.
  const chats = all.filter(({ state }) => state !== "ended");
  const chat = chats.find(({ id }) => id === wanted) ?? chats[0];
  const ranked = rows.length > 0;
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
      {ranked ? (
        <Ranking rows={rows} myRole={chat?.my_role} />
      ) : (
        <NoRanking meeting={await getNextMeeting()} />
      )}
      {/* At the end, so that nothing moves when it appears. */}
      {chat && (
        <Suspense key={chat.id}>
          <Part
            load={async () => (
              <Progress
                rows={await getMyProgress(chat.id)}
                chat={chat.id}
                ranked={ranked}
              />
            )}
          />
        </Suspense>
      )}
    </Around>
  );
}

export default function LeaderboardPage({
  searchParams,
}: PageProps<"/buddy/leaderboard">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Leaderboard searchParams={searchParams} />
    </Suspense>
  );
}
