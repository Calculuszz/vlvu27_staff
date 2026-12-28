import Image from "next/image";

/** What Staff said on one sheet, and what changed on another on top of it. */
export function ChangePair({
  heard,
  done,
  sun = false,
  sticker = false,
}: {
  heard: React.ReactNode;
  done: React.ReactNode;
  sun?: boolean;
  sticker?: boolean;
}) {
  return (
    <div className="-ml-3.5 wrap-anywhere whitespace-pre-line">
      <div className="mr-14 min-h-[162px] pt-[27px] pr-7 pb-14 pl-[30px] surface-paper">
        <p className="text-sm leading-[22px]">คุณบอกว่า</p>
        <p className="font-hand text-lg leading-8">{heard}</p>
      </div>
      <div
        className={`relative -mt-[54px] mr-[11px] ml-[31px] px-[29px] py-[31px] ${sun ? "surface-paper-sun" : "surface-paper-teal"}`}
      >
        <p className="leading-6 font-bold">เราทำแล้ว</p>
        <p>{done}</p>
        {sticker && (
          <Image
            src="/arrow.png"
            alt=""
            width={70}
            height={59}
            className="absolute top-1.5 -right-[21px] rotate-70 drop-shadow-[0_2px_2px_#3a223047]"
          />
        )}
      </div>
    </div>
  );
}
