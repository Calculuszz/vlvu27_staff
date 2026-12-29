import Image from "next/image";

const reels = {
  me: { src: "/reel-me.png", place: "left-[24.6%]" },
  partner: { src: "/reel-mate.png", place: "left-[74.6%]" },
};

/** One of the two on the tape: the letter of their name, and if they confirmed. */
type Reel = { letter?: string; on?: boolean };

/**
 * The tape of a mission, with its title written on the label. The left reel is
 * the visitor, the right one the partner. A reel has its color once that person
 * has confirmed. Everything on the tape is sized by the tape.
 */
export function MissionTape({
  title,
  playing = false,
  ...people
}: {
  title: string;
  me?: Reel;
  partner?: Reel;
  /** Turns the reels for a moment. */
  playing?: boolean;
}) {
  const both = people.me?.on && people.partner?.on;
  return (
    <div className="@container relative w-full">
      <Image
        src="/mission-tape.webp"
        alt=""
        width={760}
        height={577}
        loading="eager"
        className="h-auto w-full drop-shadow-[0_1.7cqw_1.4cqw_#3a223059]"
      />
      {(["me", "partner"] as const).map((who) => {
        const { letter, on = false } = people[who] ?? {};
        return (
          <span
            key={who}
            aria-hidden
            className={`absolute top-[50.8%] grid aspect-square w-[22.8%] -translate-1/2 place-items-center ${reels[who].place}`}
          >
            <Image
              src={reels[who].src}
              alt=""
              fill
              sizes="80px"
              loading="eager"
              className={
                !on
                  ? "opacity-25 grayscale"
                  : playing
                    ? "motion-safe:animate-reel"
                    : both
                      ? "idle-turn"
                      : ""
              }
            />
            <span
              className={`relative grid aspect-square w-[58%] place-items-center rounded-full font-head text-[max(14px,7.4cqw)] leading-none font-bold ${on ? "bg-[#fffbef]" : "border-2 border-dashed border-[#cdbbc4] bg-ink text-[#fffbef]"}`}
            >
              {letter}
            </span>
          </span>
        );
      })}
      <p className="absolute top-[18.8%] left-[10.3%] w-[77%] -rotate-[0.9deg] truncate font-hand text-[max(14px,4.8cqw)] leading-[1.25]">
        {title}
      </p>
    </div>
  );
}
