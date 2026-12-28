import Image from "next/image";
import { Bar, SlowNotice } from "@/components/state-screen";
import { columns, KraftCard, PairsHeader, PairTable } from "./layout-parts";

const widths = [
  ["w-[120px]", "w-[110px]"],
  ["w-24", "w-32"],
  ["w-[130px]", "w-[100px]"],
  ["w-[108px]", "w-[118px]"],
  ["w-[120px]", "w-24"],
] as const;

const cell = "max-sm:py-1 sm:h-[39px] sm:border-b sm:border-line sm:pl-4";
const bar = "h-[18px] max-w-full";

export function LoadingPairs() {
  return (
    <>
      <PairsHeader summary="กำลังนับจำนวนคู่">
        <button
          type="button"
          disabled
          className="flex min-h-[58px] items-center justify-center gap-2 surface-outline bg-surface px-6 leading-6 font-bold text-ink-muted"
        >
          <Image
            src="/icons/upload.svg"
            alt=""
            width={24}
            height={24}
            className="opacity-70"
          />
          นำเข้า CSV หรือ Excel
        </button>
      </PairsHeader>
      <p role="status" className="mt-[22px] flex items-center gap-2.5">
        <Image
          src="/reel-mate.png"
          alt=""
          width={24}
          height={24}
          unoptimized
          className="motion-safe:animate-spin"
        />
        กำลังโหลดรายชื่อคู่
      </p>
      <SlowNotice />
      <div className={`mt-[13px] ${columns}`}>
        <div>
          <PairTable busy>
            {widths.map(([first, second], index) => (
              <tr
                key={index}
                className="max-sm:block max-sm:border-b max-sm:border-line max-sm:py-2 max-sm:last:border-0 sm:last:*:border-0"
              >
                <td className={`${cell} max-sm:block`}>
                  <Bar className={`${bar} w-6`} />
                </td>
                <td className={`${cell} max-sm:block`}>
                  <Bar className={`${bar} ${first}`} />
                </td>
                <td className={`${cell} max-sm:block`}>
                  <Bar className={`${bar} ${second}`} />
                </td>
                <td className={`${cell} max-sm:block`}>
                  <Bar className={`${bar} w-[130px]`} />
                </td>
                <td className={`${cell} max-sm:hidden`}>
                  <Bar className={`${bar} w-[50px]`} />
                </td>
              </tr>
            ))}
          </PairTable>
          <p className="mt-[17px] text-sm leading-[22px] text-ink-muted">
            ปุ่มกดได้เมื่อโหลดเสร็จ
          </p>
        </div>
        <KraftCard
          className="px-[39px] pt-[31px] pb-[27px] xl:mt-1.5 xl:-ml-[3px] xl:w-[321px]"
          tapeClassName="-top-[11px] -rotate-3"
        >
          <h2 className="text-[21px] leading-8 font-bold">ยังไม่มีคู่</h2>
          <Bar className="mt-[13px] h-[18px] w-[180px]" />
          <Bar className="mt-3 h-[86px] w-[200px]" />
        </KraftCard>
      </div>
    </>
  );
}
