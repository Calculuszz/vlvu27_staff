import Image from "next/image";
import Link from "next/link";
import { arrow } from "@/components/ui";

export function LatestCard({
  href,
  title,
  when = "",
  cancelled = false,
}: {
  href?: string;
  title: string;
  when?: string;
  cancelled?: boolean;
}) {
  const card =
    "relative flex min-h-[119px] items-center gap-2 py-4 pr-[19px] pl-[27px] surface-paper";
  const content = (
    <>
      <Image
        src="/textures/washi.png"
        alt=""
        width={92}
        height={28}
        className="sticks-tape absolute top-0 right-[-10px] h-7 w-[92px] rotate-20 opacity-94 [--n:10]"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-[23px]">
          {cancelled ? "ยกเลิกกิจกรรม" : "ประกาศล่าสุด"} {when}
        </span>
        <span className="line-clamp-2 text-xl leading-[30px] font-bold wrap-anywhere">
          {title}
        </span>
      </span>
      {href && arrow}
    </>
  );
  return href ? (
    <Link data-card href={href} className={card}>
      {content}
    </Link>
  ) : (
    <div className={card}>{content}</div>
  );
}
