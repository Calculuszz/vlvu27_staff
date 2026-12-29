import Image from "next/image";

const reels = {
  me: { src: "/reel-me.png", place: "left-[23.6%]" },
  partner: { src: "/reel-mate.png", place: "left-[64.9%]" },
};

/**
 * The cassette of a mission, with its title written on the label. The left reel
 * is the visitor, the right one the partner. Each is there once that person has
 * confirmed.
 */
export function Cassette({
  title = "",
  me = false,
  partner = false,
  playing = false,
  big = false,
}: {
  title?: string;
  me?: boolean;
  partner?: boolean;
  /** Turns the reels for a moment. */
  playing?: boolean;
  /** Writes the title larger, for a cassette that is small itself. */
  big?: boolean;
}) {
  const confirmed = { me, partner };
  return (
    <div className="@container relative w-full max-w-[380px]">
      <Image
        src="/cassette.png"
        alt=""
        width={760}
        height={487}
        loading="eager"
        className="h-auto w-full drop-shadow-[0_1.31cqw_1.05cqw_#3a223059]"
      />
      {(["me", "partner"] as const).map(
        (who) =>
          confirmed[who] && (
            <Image
              key={who}
              src={reels[who].src}
              alt=""
              width={80}
              height={80}
              loading="eager"
              className={`absolute top-[37.3%] h-auto w-[11.54%] ${reels[who].place} ${playing ? "motion-safe:animate-reel" : me && partner ? "idle-turn" : ""}`}
            />
          ),
      )}
      {/* Sized by the cassette, so the writing stays on its line. */}
      <p
        className={`absolute top-[21.7%] left-[10.3%] w-[77%] -rotate-[0.9deg] truncate font-hand ${big ? "text-[6.3cqw] leading-[9.46cqw]" : "text-[4.6cqw] leading-[6.9cqw]"}`}
      >
        {title}
      </p>
    </div>
  );
}
