import Image from "next/image";
import Link from "next/link";
import { arrow, sticker } from "@/components/ui";
import { missionsHref, type MyMission } from "@/lib/missions/mine";
import { shortDay } from "@/lib/support/days";

const tones = { sun: "surface-paper-sun", lilac: "surface-paper-lilac" };

/** Another mission that is open. Leads to where it can be confirmed. */
export function MissionCard({
  mission: { id, title, kind, weekNo, startsOn, endsOn, points, ...mission },
  chat,
  tone,
}: {
  mission: MyMission;
  chat?: string;
  tone: keyof typeof tones;
}) {
  const special = kind === "special";
  return (
    <Link
      data-card
      href={missionsHref({ chat, mission: id })}
      className={`-mx-2.5 mt-[9px] flex min-h-[136px] items-center gap-2 py-7 pr-4 pl-[11px] ${tones[tone]}`}
    >
      <span className="grid w-[90px] shrink-0 place-items-center">
        {special ? (
          <Image
            src="/sparkle.png"
            alt=""
            width={186}
            height={220}
            className={`idle-twinkle ${sticker} -my-5 w-[84px] -rotate-8`}
          />
        ) : (
          <Image
            src="/cassette.png"
            alt=""
            width={760}
            height={487}
            className={`idle-sway ${sticker} w-[84px] -rotate-8`}
          />
        )}
      </span>
      <span className="min-w-0 flex-1 text-[15px] leading-[23px]">
        <span className="block">
          {special ? "ภารกิจพิเศษ" : `สัปดาห์ที่ ${weekNo} ·`}{" "}
          {points + mission.streakPoints} คะแนน
        </span>
        <b className="block font-head text-[21px] leading-8 font-bold wrap-anywhere">
          {title}
        </b>
        <span className="block">
          {mission.done
            ? "สำเร็จแล้ว"
            : `${shortDay(startsOn)} – ${shortDay(endsOn)}`}
        </span>
      </span>
      {arrow}
    </Link>
  );
}
