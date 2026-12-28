import type { Metadata } from "next";
import { Suspense } from "react";
import { Missions } from "./missions";

export const metadata: Metadata = { title: "จัดการภารกิจ | Vid Luv Vid U" };

/** Starts with the mission that is open now, or a new one. */
export default function MissionsPage() {
  return (
    <Suspense fallback={<p role="status">กำลังโหลด…</p>}>
      <Missions
        choose={(missions) =>
          missions.find(({ status }) => status === "open") ?? "new"
        }
      />
    </Suspense>
  );
}
