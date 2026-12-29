import { scenePaper } from "@/components/scene";
import type { NextMission } from "@/lib/missions/mine";
import { dayName, shortDay } from "@/lib/support/days";
import { CassetteOnPaper } from "./parts";

/** Between two missions. */
export function NoMission({ next }: { next?: NextMission }) {
  return (
    <div className="-mt-2.5">
      <CassetteOnPaper
        title={next ? `สัปดาห์ที่ ${next.weekNo}` : "เร็ว ๆ นี้"}
        className="w-[88.3%]"
        strip="top-[34px] h-[184px]"
      />
      <div className={`${scenePaper} mt-[26px] mb-5 py-[34px]`}>
        <h1 className="text-[27px] leading-[39px] font-bold">
          {next
            ? `ภารกิจใหม่มาวัน${dayName(next.startsOn).split(" ")[0]}`
            : "ยังไม่มีภารกิจใหม่"}
        </h1>
        <p className="mt-[7px]">
          {next && `สัปดาห์ที่ ${next.weekNo} เปิด ${shortDay(next.startsOn)} `}
          ตอนนี้ยังไม่ต้องทำอะไร
        </p>
      </div>
    </div>
  );
}
