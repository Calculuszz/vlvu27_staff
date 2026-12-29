import Image from "next/image";

const sizes = {
  small: {
    width: 62,
    frame: "h-[75px] w-[62px]",
    photo: "top-[4.1px] left-[4.5px] h-14 w-[53px] pt-3.5 text-2xl leading-9",
  },
  medium: {
    width: 78,
    frame: "h-[94.6px] w-[78px]",
    photo: "top-[5.2px] left-[5.7px] h-[70.2px] w-[66.6px] text-2xl leading-9",
  },
  /** To put a photo in, so the words in it are small. */
  frame: {
    width: 150,
    frame: "h-[182.5px] w-[150px]",
    photo:
      "top-2.5 left-[11px] h-[135px] w-32 pb-[25px] text-[15px] leading-[22.5px]",
  },
  large: {
    width: 178,
    frame: "h-[216px] w-[178px]",
    photo:
      "top-[11.9px] left-[13px] h-40 w-[152px] pt-5 text-[53px] leading-[79.5px]",
  },
};
const tones = {
  lilac: "bg-ci-lilac",
  sun: "bg-ci-sun",
  teal: "bg-ci-teal",
};

/** A photo, or the letter that someone's name starts with. */
export function Polaroid({
  letter,
  photo: picture,
  size,
  tone = "lilac",
  caption,
  className = "",
}: {
  letter: React.ReactNode;
  /** A JPEG in base64. */
  photo?: string | null;
  size: keyof typeof sizes;
  tone?: keyof typeof tones;
  caption?: string;
  className?: string;
}) {
  const { width, frame, photo } = sizes[size];
  return (
    <span
      className={`relative block drop-shadow-[0_3px_2px_#3a223052] ${frame} ${className}`}
    >
      <Image
        src="/polaroid.png"
        alt=""
        fill
        sizes={`${width}px`}
        loading="eager"
      />
      <span
        aria-hidden
        className={`absolute grid place-items-center font-bold ${tones[tone]} ${photo}`}
      >
        {picture ? (
          <Image
            src={`data:image/jpeg;base64,${picture}`}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        ) : (
          letter
        )}
      </span>
      {caption && (
        <span
          aria-hidden
          className={`absolute truncate text-center font-hand ${size === "frame" ? "inset-x-2 top-[150px] text-sm leading-[22px]" : "inset-x-3 top-[178px] text-[16.6px] leading-[26px]"}`}
        >
          {caption}
        </span>
      )}
    </span>
  );
}
