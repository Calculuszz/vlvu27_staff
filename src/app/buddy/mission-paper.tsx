import Link from "next/link";
import { MissionTape } from "@/components/mission-tape";
import { heart, PixelArt } from "@/components/pixel-art";
import { Mark } from "@/components/ticket";
import { mainButton } from "@/components/ui";

/** Whether one of the two has confirmed. */
export function Confirmed({
  who,
  confirmed = false,
  children,
}: {
  who: "me" | "partner";
  confirmed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5 leading-[22px] not-first:border-l-2 not-first:border-dashed not-first:border-[#8a7280] not-first:pl-3 max-[380px]:gap-1.5 max-[380px]:text-sm max-[380px]:not-first:pl-1.5">
      <Mark on={confirmed} className="max-[380px]:size-7!" />
      <span className="min-w-0">
        <b className="block text-[17px] max-[380px]:text-base">
          {who === "me" ? "คุณ" : "คู่ของคุณ"}
        </b>{" "}
        <span className={confirmed ? "font-bold text-ok" : ""}>{children}</span>
      </span>
    </span>
  );
}

/** The coral ticket with the mission of this week, under its tape. */
export function MissionPaper({
  tape,
  label,
  title,
  button,
  children,
}: {
  tape: React.ComponentProps<typeof MissionTape>;
  label: string;
  title: React.ReactNode;
  button: { href: React.ComponentProps<typeof Link>["href"]; label: string };
  /** Two lines of 22px. */
  children: React.ReactNode;
}) {
  const hearts = "absolute top-[29px] stroke-[#fffbef]";
  return (
    <section
      aria-label="ภารกิจ"
      className="relative -mx-2 mt-11 px-6 py-[15px] surface-ticket"
    >
      <span className="absolute inset-0 bg-[#e6705a] creased ticket-edge" />
      <div className="relative bg-[#fffbef]">
        <div className="relative h-[92px] overflow-hidden bg-[#bcdad5] creased">
          <PixelArt {...heart} side={6} className={`${hearts} left-1.5`} />
          <PixelArt {...heart} side={6} className={`${hearts} right-1`} />
        </div>
        <div className="absolute -top-[65px] left-[calc(50%-100px)] w-[200px] -rotate-2">
          <MissionTape {...tape} />
        </div>
        <div className="px-2.5 pt-[11px] pb-[13px]">
          <p className="text-center">{label}</p>
          <h2 className="min-h-[38px] text-center text-[26px] leading-[38px] font-bold text-balance wrap-anywhere">
            {title}
          </h2>
          <div className="mt-3 flex min-h-[70px] items-stretch border-t-2 border-dashed border-[#8a7280] pt-3">
            {children}
          </div>
          <Link href={button.href} className={`${mainButton} mt-3.5`}>
            {button.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
