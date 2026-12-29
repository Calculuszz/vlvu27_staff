import type { Metadata } from "next";
import { Suspense } from "react";
import { Missions } from "../missions";

export const metadata: Metadata = { title: "เพิ่มภารกิจ | Vid Luv Vid U" };

export default function NewMissionPage() {
  return (
    <Suspense fallback={<p role="status">กำลังโหลด…</p>}>
      <Missions choose={() => "new"} />
    </Suspense>
  );
}
