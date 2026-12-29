import type { Metadata } from "next";
import { Suspense } from "react";
import { Missions } from "../missions";

export const metadata: Metadata = { title: "แก้ภารกิจ | Vid Luv Vid U" };

type Props = PageProps<"/buddy/admin/missions/[id]">;

async function Mission({ params, searchParams }: Props) {
  const { id } = await params;
  const { added } = await searchParams;
  return (
    <Missions
      choose={(missions) => missions.find((mission) => mission.id === id)}
      added={Boolean(added)}
    />
  );
}

export default function MissionPage(props: Props) {
  return (
    <Suspense fallback={<p role="status">กำลังโหลด…</p>}>
      <Mission {...props} />
    </Suspense>
  );
}
