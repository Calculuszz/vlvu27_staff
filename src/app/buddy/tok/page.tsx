import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage, Notice } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { listClips } from "@/lib/clips/data";
import { listChats } from "@/lib/messages/data";
import { Clips } from "./clips";

export const metadata: Metadata = { title: "Vid Love Tok | Vid Luv Vid U" };

async function Tok({
  searchParams,
}: Pick<PageProps<"/buddy/tok">, "searchParams">) {
  const { clip, chat } = await searchParams;
  await requireAlias("/buddy/tok");
  const [clips, chats] = await Promise.all([listClips(), listChats()]);
  if (clips.length === 0) {
    return (
      <Notice
        title="ยังไม่มีคลิปให้ดู"
        main={{ href: "/buddy", label: "กลับไปหน้าแรก" }}
      >
        ทีมกำลังเลือกคลิปอยู่ มีเมื่อไรจะขึ้นในหน้าแรกของ Buddy–Budder
      </Notice>
    );
  }
  return (
    <Clips
      key={String(clip)}
      clips={clips}
      // A link from the chat, whose clip may have been hidden since.
      start={Math.max(
        clips.findIndex(({ id }) => id === clip),
        0,
      )}
      chats={chats.filter(({ state }) => state === "open")}
      chat={typeof chat === "string" ? chat : undefined}
    />
  );
}

export default function TokPage({ searchParams }: PageProps<"/buddy/tok">) {
  return (
    <BuddyPage
      title={<span className="font-head font-normal">Vid Love Tok</span>}
      back={{ href: "/buddy", label: "กลับไปหน้าแรกของ Buddy–Budder" }}
    >
      <Suspense fallback={<Loading />}>
        <Tok searchParams={searchParams} />
      </Suspense>
    </BuddyPage>
  );
}
