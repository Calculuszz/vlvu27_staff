import Link from "next/link";
import { mainButton } from "@/components/ui";
import { listMissions } from "@/lib/missions/data";
import { nextMission } from "@/lib/missions/next";
import type { Mission } from "@/lib/missions/schema";
import { hasRole } from "@/lib/staff/roles";
import { today } from "@/lib/support/days";
import { NoAccess } from "../../../admin-shell";
import { MissionBoard } from "./board";

/** The form next to the list, which all three mission pages show. */
export async function Missions({
  choose,
  added,
}: {
  /** The mission to put in the form: one, a new one, or one that is not there. */
  choose: (missions: Mission[]) => Mission | "new" | undefined;
  added?: boolean;
}) {
  if (!(await hasRole("buddy_admin", "/buddy/admin/missions"))) {
    return <NoAccess />;
  }
  const missions = await listMissions();
  const chosen = choose(missions);
  if (!chosen) {
    return (
      <>
        <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
          ไม่พบภารกิจนี้
        </h1>
        <Link
          href="/buddy/admin/missions"
          className={`${mainButton} mt-4 w-fit`}
        >
          ดูภารกิจทั้งหมด
        </Link>
      </>
    );
  }
  const mission = chosen === "new" ? undefined : chosen;
  return (
    <MissionBoard
      key={mission?.id}
      missions={missions}
      mission={mission}
      suggestion={nextMission(missions, today())}
      added={added}
    />
  );
}
