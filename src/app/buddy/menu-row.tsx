import Image from "next/image";
import Link from "next/link";
import { arrow, sticker } from "@/components/ui";

const pictures = {
  envelope: { src: "/envelope.png", width: 78, height: 55 },
  plane: { src: "/paper-plane.png", width: 78, height: 63 },
  star: { src: "/star.png", width: 67, height: 66 },
  strip: { src: "/photo-strip.png", width: 23, height: 66 },
};

/** A strip of paper that leads to another page of Buddy–Budder. */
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
  return (
    <Link
      href={href}
      className="flex min-h-[116px] items-center gap-3.5 pt-[19px] pr-[21px] pb-[21px] pl-[19px] surface-paper"
    >
      <span className="grid h-[72px] w-[78px] shrink-0 place-items-center">
        <Image
          {...pictures[picture]}
          alt=""
          className={`-rotate-6 ${picture === "envelope" ? "h-auto" : sticker}`}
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
