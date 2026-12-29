import Link from "next/link";
import { missionsHref, type MyMission } from "@/lib/missions/mine";

/** What has closed, folded away at the end of the page. */
export function PastMissions({
  missions,
  chat,
}: {
  missions: MyMission[];
  chat?: string;
}) {
  if (missions.length === 0) return null;
  return (
    <details className="-mx-2.5 mt-6 px-6 py-3.5 surface-paper">
      <summary className="min-h-11 cursor-pointer content-center font-bold">
        ภารกิจที่ผ่านมา {missions.length} ภารกิจ
      </summary>
      <ul>
        {missions.map((mission) => (
          <li key={mission.id} className="border-t border-line">
            <Link
              href={missionsHref({ chat, mission: mission.id })}
              className="block py-2.5 leading-6"
            >
              <b className="block wrap-anywhere underline">{mission.title}</b>
              <span className="text-sm">
                {mission.kind === "special"
                  ? "ภารกิจพิเศษ"
                  : `สัปดาห์ที่ ${mission.weekNo}`}
                {" · "}
                {mission.done
                  ? `สำเร็จ ได้ ${mission.points + mission.streakPoints} คะแนน`
                  : "ยืนยันไม่ครบสองคน"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
