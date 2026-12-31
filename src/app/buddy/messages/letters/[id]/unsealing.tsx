import Image from "next/image";

const envelope = {
  src: "/envelope-open.png",
  width: 760,
  height: 789,
  sizes: "402px",
  loading: "eager",
} as const;
const whole = "h-auto max-w-none w-full";
/** Down with the end of the letter, or a long one would start below the screen. */
const place =
  "pointer-events-none absolute left-[calc(50%-201px)] w-[402px] -rotate-2 animate-envelope-settles motion-reduce:hidden";

/**
 * Lets a letter come out of its envelope, which is cut along the fold meanwhile:
 * the flap is behind the letter, and the pocket in front of it. OpenEnvelope is
 * there before and after that.
 */
export function Unsealing({
  moving,
  children,
}: {
  moving: boolean;
  /** The letter. It stays the same element, so a press on it is not lost. */
  children: React.ReactNode;
}) {
  return (
    <div className="relative isolate z-10">
      {moving && (
        <div aria-hidden className={place}>
          <Image {...envelope} alt="" className={`${whole} unseal-inside`} />
        </div>
      )}
      <div
        className={`relative ${moving ? "motion-safe:animate-letter-rises" : ""}`}
      >
        {children}
        {moving && (
          <div aria-hidden className="unfolding motion-reduce:hidden" />
        )}
      </div>
      {moving && (
        <div aria-hidden className={place}>
          <Image {...envelope} alt="" className={`${whole} unseal-pocket`} />
          <Image
            src="/envelope.png"
            alt=""
            width={760}
            height={538}
            sizes="402px"
            loading="eager"
            className="absolute top-[40%] h-[60%] w-full unseal-flap"
          />
        </div>
      )}
    </div>
  );
}
