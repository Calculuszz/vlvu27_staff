import Image from "next/image";
import Link from "next/link";
import { Cassette } from "@/components/cassette";
import { plainButton } from "@/components/ui";

const reels = { me: "/reel-me.png", partner: "/reel-mate.png" };

/** Whether one of the two has confirmed. The reel is the one in the cassette. */
export function Confirmed({
  who,
  confirmed = false,
  children,
}: {
  who: keyof typeof reels;
  confirmed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-start gap-2 leading-[22px] first:w-[51.3%] last:flex-1">
      <Image
        src={confirmed ? reels[who] : "/textures/crayon-ring.png"}
        alt=""
        width={40}
        height={40}
        className="mt-px size-10 shrink-0"
      />
      <span className="min-w-0">
        <b className="block">{who === "me" ? "คุณ" : "คู่ของคุณ"}</b>
        {children}
      </span>
    </span>
  );
}

/** The coral paper with the mission of this week, under its cassette. */
export function MissionPaper({
  cassette,
  label,
  title,
  button,
  children,
}: {
  cassette: Omit<React.ComponentProps<typeof Cassette>, "big">;
  label: string;
  title: React.ReactNode;
  button: { href: React.ComponentProps<typeof Link>["href"]; label: string };
  /** Two lines of 22px. */
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label="ภารกิจ"
      className="relative -mx-[10.1px] mt-[41.7px] min-h-[326.6px] px-[24.1px] pt-[117.1px] pb-[16.3px] surface-paper-coral"
    >
      <div className="absolute top-[-37.7px] left-[calc(50%-110px)] w-[222px] -rotate-2">
        <Cassette big {...cassette} />
      </div>
      <p className="text-center">{label}</p>
      <h2 className="min-h-[38px] text-center text-[25px] leading-[38px] font-bold wrap-anywhere">
        {title}
      </h2>
      <div className="mt-3 flex min-h-11">{children}</div>
      <Link href={button.href} className={`${plainButton} mt-[11.2px]`}>
        {button.label}
      </Link>
    </section>
  );
}
