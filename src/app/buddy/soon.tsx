import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage, Notice, quietButton } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { buddyTabs } from "./tabs";

const toChat = { href: "/buddy/messages", label: "ไปที่แชทกับคู่" };

export async function SoonNotice({
  page,
  name,
}: {
  page: string;
  name: string;
}) {
  await requireAlias(page);
  return (
    <Notice
      title={`${name}ยังไม่เปิด`}
      main={toChat}
      more={
        <Link href="/buddy/partner" className={quietButton}>
          ดูโปรไฟล์คู่
        </Link>
      }
    >
      กำลังทำอยู่ ระหว่างนี้คุยกับคู่ในแชทได้เลย
    </Notice>
  );
}

/**
 * Stands in for a page of the menu that nobody has built yet, so the menu never
 * leads to a missing page. The card that builds the page replaces it.
 */
export function SoonPage({
  page,
  name,
  children,
}: {
  page: string;
  name: string;
  /** Something to show above the notice. */
  children?: React.ReactNode;
}) {
  return (
    <BuddyPage title={name} tabs={buddyTabs}>
      {children}
      <Suspense fallback={<Loading />}>
        <SoonNotice page={page} name={name} />
      </Suspense>
    </BuddyPage>
  );
}
