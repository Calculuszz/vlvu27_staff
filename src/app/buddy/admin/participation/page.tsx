import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { mainButton } from "@/components/ui";
import { listParticipation, listWeeks } from "@/lib/participation/data";
import { hasRole } from "@/lib/staff/roles";
import { today } from "@/lib/support/days";
import { NoAccess } from "../../../admin-shell";
import { ParticipationBoard } from "./board";

export const metadata: Metadata = { title: "การเข้าร่วม | Vid Luv Vid U" };

function Header({
  summary,
  children,
}: {
  summary: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <header>
        <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
          การเข้าร่วม
        </h1>
        <p>{summary}</p>
      </header>
      {children}
    </div>
  );
}

async function Participation() {
  const mayOpen = await hasRole("buddy_admin", "/buddy/admin/participation");
  if (!mayOpen) return <NoAccess />;
  const [pairs, weeks] = await Promise.all([listParticipation(), listWeeks()]);
  return (
    <>
      <Header summary={`จาก ${pairs.length} คู่ เห็นเป็นจำนวน ไม่เห็นข้อความที่คุยกัน`}>
        {pairs.length > 0 && (
          // Not a Link, which could ask for the file before anyone presses it.
          <a href="/buddy/admin/participation/export" className={mainButton}>
            <Image src="/icons/download.svg" alt="" width={24} height={24} />
            Export
          </a>
        )}
      </Header>
      <ParticipationBoard pairs={pairs} weeks={weeks} today={today()} />
    </>
  );
}

export default function ParticipationPage() {
  return (
    <Suspense
      fallback={
        <>
          <Header summary="กำลังนับจำนวนคู่" />
          <Loading />
        </>
      }
    >
      <Participation />
    </Suspense>
  );
}
