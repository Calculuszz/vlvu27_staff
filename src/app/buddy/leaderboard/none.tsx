import Image from "next/image";
import Link from "next/link";
import { scenePaper } from "@/components/scene";
import { mainButton, sticker } from "@/components/ui";
import { bangkokDay, shortDay } from "@/lib/support/days";

const stars = [
  "top-[80px] left-[30px] w-[110px] -rotate-8 text-[37px]",
  "top-[30px] left-[132px] w-[130px] rotate-4 text-[44px]",
  "top-[96px] left-[250px] w-[104px] rotate-10 text-[35px]",
];

/** Before the first ranking. */
export function NoRanking({ meeting }: { meeting?: string }) {
  return (
    <>
      <div aria-hidden className="relative -mt-7 h-[303px]">
        <div className="absolute -inset-x-[53px] top-[104px] h-[181px] -rotate-3 surface-paper-sun" />
        <div className="absolute left-1/2 h-full w-[390px] -translate-x-1/2">
          {stars.map((place) => (
            <div key={place} className={`absolute idle-twinkle ${place}`}>
              <Image
                src="/star.png"
                alt=""
                width={220}
                height={218}
                loading="eager"
                className={`${sticker} w-full`}
              />
              <span className="absolute inset-0 top-[9px] grid place-items-center font-head font-bold">
                ?
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className={`${scenePaper} pt-8 pb-8`}>
        <h1 className="text-[28px] leading-10 font-bold">ยังไม่เริ่มนับอันดับ</h1>
        <p className="mt-[7px]">
          อันดับแรกจะขึ้นหลังประชุมสามัญ
          {meeting && ` ${shortDay(bangkokDay(meeting))}`} ทำภารกิจไว้ก่อนได้
          คะแนนเก็บให้แล้ว
        </p>
      </div>
      <Link href="/buddy/missions" className={`${mainButton} mt-[77px]`}>
        ไปที่ภารกิจ
      </Link>
    </>
  );
}
