import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { Page } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { readLetter } from "@/lib/letters/data";
import { dayName } from "@/lib/letters/when";
import { listChats } from "@/lib/messages/data";
import { partnerName, partnerRole } from "@/lib/messages/schema";
import { MarkRead } from "../../../../notifications/mark-read";
import { OpenButton } from "../open-button";
import { ClosedEnvelope } from "../pictures";
import { LetterView } from "./view";

export const metadata: Metadata = { title: "จดหมายลับ | Vid Luv Vid U" };

const Around = ({
  waiting,
  children,
}: {
  waiting?: boolean;
  children: React.ReactNode;
}) => (
  <Page
    title="จดหมายลับ"
    back={{ href: "/buddy/messages/letters", label: "กลับไปที่จดหมายลับ" }}
    waiting={waiting}
  >
    {children}
  </Page>
);

async function Details({
  params,
}: Pick<PageProps<"/buddy/messages/letters/[id]">, "params">) {
  const { id } = await params;
  await requireAlias(`/buddy/messages/letters/${id}`);
  const [letter, chats] = await Promise.all([readLetter(id), listChats()]);
  if (!letter) notFound();
  const chat = chats.find((item) => item.id === letter.pair_id);

  return (
    <Around>
      {!letter.is_mine && <MarkRead ids={[letter.id]} />}
      {letter.is_open === false && letter.status === "shown" ? (
        <>
          <div className="relative h-[388px]">
            <ClosedEnvelope className="absolute top-[98px] left-[calc(50%-173px)] w-[346px] idle-float -rotate-4" />
          </div>
          <p className="text-sm leading-[22px]">
            มาถึง{dayName(letter.sent_at)}
          </p>
          <h1 className="text-[21px] leading-8 font-bold wrap-anywhere">
            จาก {letter.signed_as}
          </h1>
          <OpenButton id={letter.id} className="mt-auto pt-8" />
        </>
      ) : (
        <LetterView
          key={letter.id}
          letter={letter}
          partner={chat ? partnerName(chat) : partnerRole(letter.my_role)}
          day={dayName(letter.sent_at)}
          canAnswer={chat?.state === "open"}
        />
      )}
    </Around>
  );
}

export default function LetterPage({
  params,
}: PageProps<"/buddy/messages/letters/[id]">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Details params={params} />
    </Suspense>
  );
}
