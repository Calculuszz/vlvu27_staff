import { Cassette } from "@/components/cassette";

/** The cassette on a strip of paper that runs off both sides of the page. */
export function CassetteOnPaper({
  className,
  strip,
  ...cassette
}: React.ComponentProps<typeof Cassette> & {
  /** How wide the cassette is. */
  className: string;
  /** Where the strip starts and how high it is. */
  strip: string;
}) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className={`absolute -inset-x-[49px] -rotate-[2.6deg] surface-paper-blush ${strip}`}
      />
      <div className={`relative mx-auto max-w-[380px] ${className}`}>
        <Cassette {...cassette} />
      </div>
    </div>
  );
}
