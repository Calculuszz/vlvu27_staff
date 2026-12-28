import Image from "next/image";

/** A photo of the letter someone's nickname starts with. */
export function Polaroid({
  letter,
  size,
  caption,
  className = "",
}: {
  letter: string;
  size: "small" | "large";
  caption?: string;
  className?: string;
}) {
  const large = size === "large";
  return (
    <span
      className={`relative block drop-shadow-[0_3px_2px_#3a223052] ${large ? "h-[216px] w-[178px]" : "h-[75px] w-[62px]"} ${className}`}
    >
      <Image
        src="/polaroid.png"
        alt=""
        fill
        sizes={large ? "178px" : "62px"}
        loading="eager"
      />
      <span
        aria-hidden
        className={`absolute grid place-items-center bg-ci-lilac font-bold ${large ? "top-[11.9px] left-[13px] h-40 w-[152px] pt-5 text-[53px] leading-[79.5px]" : "top-[4.1px] left-[4.5px] h-14 w-[53px] pt-3.5 text-2xl leading-9"}`}
      >
        {letter}
      </span>
      {caption && (
        <span
          aria-hidden
          className="absolute inset-x-3 top-[178px] truncate text-center font-hand text-[16.6px] leading-[26px]"
        >
          {caption}
        </span>
      )}
    </span>
  );
}
