import Image from "next/image";
import Link from "next/link";
import type { Announcement } from "@/lib/announcements/schema";
import { changesOf } from "@/lib/announcements/when";
import { bangkokDay, clock, dayName } from "@/lib/support/days";

/** A title with its English words in the lettering of the headings. */
export function Headline({ children }: { children: string }) {
  return children
    .split(/([A-Za-z]+(?:[ '’&–-]+[A-Za-z]+)*)/)
    .map((part, index) =>
      index % 2 ? (
        <span key={index} className="font-head font-bold">
          {part}
        </span>
      ) : (
        part
      ),
    );
}

/** Something that changed. Read aloud as "from this to that". */
function Changed({ from, children }: { from: string; children: string }) {
  return (
    <>
      <span className="sr-only">เดิม </span>
      <s className="font-medium">{from}</s>{" "}
      <span className="sr-only">เปลี่ยนเป็น </span>
      {children}
    </>
  );
}

type Event = Pick<
  Announcement,
  "starts_at" | "previous_starts_at" | "place" | "previous_place"
>;

/** "พุธ 13 ม.ค. เวลา 17.00 น.", with what it was before when it changed. */
export function When({ event, joint = " " }: { event: Event; joint?: string }) {
  const { starts_at: now, previous_starts_at: before } = event;
  if (!now) return null;
  const changes = changesOf(event);
  const day = dayName(bangkokDay(now));
  const time = `${clock(now)}\u00a0น.`;
  if (before && changes.day)
    return (
      <Changed
        from={`${dayName(bangkokDay(before))}${joint}${clock(before)} น.`}
      >{`${day}${joint}${time}`}</Changed>
    );
  return (
    <>
      {day}
      {joint}
      <Clock event={event} />
    </>
  );
}

/** "17.00 น.", for a place that already tells the day. */
export function Clock({ event }: { event: Event }) {
  const { starts_at: now, previous_starts_at: before } = event;
  if (!now) return null;
  const time = `${clock(now)}\u00a0น.`;
  return before && changesOf(event).clock ? (
    <Changed from={clock(before)}>{time}</Changed>
  ) : (
    time
  );
}

export function Place({ event }: { event: Event }) {
  return event.previous_place && changesOf(event).place ? (
    <Changed from={event.previous_place}>{event.place}</Changed>
  ) : (
    event.place
  );
}

const pagers = {
  overview: {
    screen: "left-[15.8%]",
    label: "text-[15px] leading-[22px]",
    title: "text-[25px] leading-9",
  },
  // Tilted, so the text starts further from the edge.
  tilted: {
    screen: "left-[19%]",
    label: "text-sm leading-[22px]",
    title: "text-[23px] leading-7",
  },
};

/** The pager with up to three lines on its screen. */
export function Pager({
  size = "tilted",
  label,
  strong = false,
  title,
  href,
  poke = false,
  children,
}: {
  size?: keyof typeof pagers;
  label: React.ReactNode;
  /** For a label that Staff should not miss. */
  strong?: boolean;
  title: React.ReactNode;
  /** Where pressing the pager leads. */
  href?: string;
  /** Whether a hand taps the pager, for something not opened yet. */
  poke?: boolean;
  children?: React.ReactNode;
}) {
  const text = pagers[size];
  return (
    <div className="relative aspect-[358/256]">
      <Image
        src="/pager.png"
        alt=""
        fill
        sizes="(min-width: 480px) 448px, 92vw"
        priority
        className="drop-shadow-[0_5px_4px_#3a223059]"
      />
      <div
        className={`absolute top-[16%] right-[13%] bottom-[28%] flex flex-col justify-center wrap-anywhere ${text.screen}`}
      >
        <p className={`${text.label} ${strong ? "font-bold" : ""}`}>{label}</p>
        <p className={`mt-px line-clamp-2 font-bold ${text.title}`}>{title}</p>
        {children && (
          <p
            className={`mt-px line-clamp-2 leading-6 font-semibold ${poke ? "pr-[25%]" : ""}`}
          >
            {children}
          </p>
        )}
      </div>
      {href && (
        <Link href={href} className="absolute inset-0 rounded-[34px]">
          <span className="sr-only">ดูรายละเอียด{title}</span>
          {poke && (
            <>
              <span className="absolute top-[51.6%] left-[65.9%] aspect-square w-[11.2%] poke-ring rounded-full border-3 border-ink" />
              <Image
                src="/ticket/hand.webp"
                alt=""
                width={112}
                height={117}
                loading="eager"
                className="absolute top-[54.7%] left-[68.7%] h-auto w-[31.3%] max-w-none poke-hand rotate-14 drop-shadow-[0_4px_4px_#14080e66]"
              />
            </>
          )}
        </Link>
      )}
    </div>
  );
}
