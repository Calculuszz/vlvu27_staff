"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";

export function RoundPicker({
  rounds,
  current,
}: {
  rounds: number[];
  current: number;
}) {
  const router = useRouter();
  return (
    <label className="relative flex w-[171px] flex-col gap-1 leading-6 font-bold">
      รอบ
      <select
        value={current}
        className="min-h-[54px] w-full appearance-none surface-outline bg-surface pr-10 pl-3.5 font-medium outline-none"
        onChange={(event) =>
          router.push(`/care/admin/results?round=${event.target.value}`)
        }
      >
        {rounds.map((round) => (
          <option key={round} value={round}>
            รอบที่ {round}
          </option>
        ))}
      </select>
      <Image
        src="/icons/caret-right.svg"
        alt=""
        width={18}
        height={18}
        className="pointer-events-none absolute right-4 bottom-[18px] rotate-90"
      />
    </label>
  );
}
