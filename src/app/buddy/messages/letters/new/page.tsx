import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { Notice, Page } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { getRevealDate } from "@/lib/letters/data";
import { listChats } from "@/lib/messages/data";
import { getMe } from "@/lib/staff/me";
import { bangkokDay, shortDay } from "@/lib/support/days";
import { WriteLetter } from "./form";

export const metadata: Metadata = { title: "เขียนจดหมายลับ | Vid Luv Vid U" };

const Around = ({
  waiting,
  children,
}: {
  waiting?: boolean;
  children: React.ReactNode;
}) => (
  <Page
    title="เขียนจดหมายลับ"
    back={{ href: "/buddy/messages/letters", label: "กลับไปที่จดหมายลับ" }}
    waiting={waiting}
  >
    {children}
  </Page>
);

async function Write({
  searchParams,
}: Pick<PageProps<"/buddy/messages/letters/new">, "searchParams">) {
  const { chat: wanted } = await searchParams;
  const alias = await requireAlias("/buddy/messages/letters/new");
  const [me, all, revealAt] = await Promise.all([
    getMe(),
    listChats(),
    getRevealDate(),
  ]);
  const chats = all.filter(({ state }) => state === "open");
  // An old link, or none. The database checks the ID again.
  const chat = chats.find(({ id }) => id === wanted) ?? chats[0];
  if (!chat || !me) {
    return (
      <Around>
        <Notice
          title="ยังเขียนไม่ได้"
          main={{
            href: "/buddy/messages/letters",
            label: "กลับไปที่จดหมายลับ",
          }}
        >
          ตอนนี้ยังไม่มีคู่ที่ส่งจดหมายหาได้ เมื่อ HR จับคู่ให้แล้วจะเขียนได้ที่หน้านี้
        </Notice>
      </Around>
    );
  }
  return (
    <WriteLetter
      key={chat.id}
      account={me.account}
      alias={alias}
      chat={chat}
      chats={chats}
      reveal={
        revealAt === null
          ? undefined
          : new Date(revealAt) <= new Date()
            ? "now"
            : shortDay(bangkokDay(revealAt))
      }
    />
  );
}

export default function WriteLetterPage({
  searchParams,
}: PageProps<"/buddy/messages/letters/new">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Write searchParams={searchParams} />
    </Suspense>
  );
}
