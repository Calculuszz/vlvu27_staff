import Image from "next/image";
import Link from "next/link";
import { arrow, sticker } from "@/components/ui";

const pictures = {
  envelope: { src: "/envelope.png", width: 78, height: 55, idle: "idle-float" },
  plane: { src: "/paper-plane.png", width: 78, height: 63, idle: "idle-fly" },
  star: { src: "/star.png", width: 67, height: 66, idle: "idle-twinkle" },
  tok: { src: "/tok.png", width: 62, height: 69, idle: "idle-sway" },
};

/** A strip of paper that leads to another page of Buddy&Budder. */
export function MenuRow({
  href,
  picture,
  title,
  children,
}: {
  href: React.ComponentProps<typeof Link>["href"];
  picture: keyof typeof pictures;
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  const { idle, ...image } = pictures[picture];
  return (
    <Link
      data-card
      href={href}
      className="flex min-h-[116px] items-center gap-3.5 pt-[19px] pr-[21px] pb-[21px] pl-[19px] surface-paper"
    >
      <span className="grid h-[72px] w-[78px] shrink-0 place-items-center">
        <Image
          {...image}
          alt=""
          className={`${idle} -rotate-6 ${picture === "envelope" ? "h-auto" : sticker}`}
        />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-xl leading-[30px]">{title}</b>
        <span className="block min-h-[23px] text-[15px] leading-[23px]">
          {children}
        </span>
      </span>
      {arrow}
    </Link>
  );
}
