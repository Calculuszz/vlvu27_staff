import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { Notice } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { listChats, listLatestMessages } from "@/lib/messages/data";
import { dayOf } from "@/lib/messages/time";
import { Chat } from "./chat";
import { MessagesFrame } from "./frame";

export const metadata: Metadata = { title: "แชทกับคู่ | Vid Luv Vid U" };

const Around = ({
  waiting,
  children,
}: {
  waiting?: boolean;
  children: React.ReactNode;
}) => (
  <MessagesFrame current="chat" title="ข้อความ" waiting={waiting}>
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-7 pb-6">
      {children}
    </div>
  </MessagesFrame>
);

async function Messages({
  searchParams,
}: Pick<PageProps<"/buddy/messages">, "searchParams">) {
  const { chat: wanted } = await searchParams;
  await requireAlias("/buddy/messages");
  const chats = await listChats();
  // An old link, or none. The database checks the ID again.
  const chat = chats.find(({ id }) => id === wanted) ?? chats[0];
  if (!chat) {
    return (
      <Around>
        <Notice
          title="ยังไม่มีคู่ของคุณ"
          main={{ href: "/", label: "กลับไปหน้า Overview" }}
        >
          HR กำลังจับคู่ให้ เมื่อเรียบร้อยแล้วแชทกับคู่จะเปิดในหน้านี้
        </Notice>
      </Around>
    );
  }
  return (
    <Chat
      key={chat.id}
      chat={chat}
      chats={chats}
      initial={await listLatestMessages(chat.id)}
      today={dayOf(new Date())}
    />
  );
}

export default function MessagesPage({
  searchParams,
}: PageProps<"/buddy/messages">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Messages searchParams={searchParams} />
    </Suspense>
  );
}
