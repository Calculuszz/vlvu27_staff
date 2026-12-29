import { arrow } from "@/components/ui";
import { SystemLink } from "./system-link";

type Pixels = { color: string; left: number; art: string[] };

export const heart: Pixels = {
  color: "#d9553e",
  left: 16,
  art: [".##.##.", "#..#..#", "#.....#", ".#...#.", "..#.#..", "...#..."],
};
export const smile: Pixels = {
  color: "#2f7f7a",
  left: 16,
  art: [
    "..#...#..",
    "..#...#..",
    ".........",
    "#.......#",
    ".#.....#.",
    "..#####..",
  ],
};

const side = 10;

function PixelArt({ color, left, art }: Pixels) {
  return (
    <svg
      aria-hidden
      fill={color}
      className="absolute top-2 h-[60px] w-[90px] origin-top-left stroke-[#fffbef] max-[350px]:scale-75"
      style={{ left }}
    >
      {art.flatMap((row, y) =>
        [...row].map(
          (pixel, x) =>
            pixel === "#" && (
              <rect
                key={`${x} ${y}`}
                x={x * side}
                y={y * side}
                width={side}
                height={side}
              />
            ),
        ),
      )}
    </svg>
  );
}

/** The way into one of the two systems: a ticket with a picture on it. */
export function SystemTicket({
  href,
  better,
  name,
  about,
  tag,
  paper,
  frame,
  pixels,
  picture,
}: {
  href: string;
  /** See SystemLink. */
  better?: Promise<string | undefined>;
  /** In two lines. */
  name: [string, string];
  about: string;
  tag: React.ReactNode;
  /** The color of the ticket, and the one behind the picture. */
  paper: string;
  frame: string;
  pixels: Pixels;
  picture: React.ReactNode;
}) {
  return (
    <SystemLink
      href={href}
      better={better}
      className="relative block h-[194px] surface-ticket"
    >
      <span className={`absolute inset-0 creased ticket-edge ${paper}`} />
      <span className="absolute inset-x-6 inset-y-[15px] flex bg-[#fffbef]">
        <span
          className={`relative w-[122px] shrink-0 overflow-hidden creased max-[350px]:w-[92px] ${frame}`}
        >
          <PixelArt {...pixels} />
          {picture}
        </span>
        <span className="flex min-w-0 flex-1 flex-col pt-[11px] pr-1 pb-2 pl-3.5 max-[350px]:pl-2.5">
          <span className="block font-head text-[32px] leading-[34px] font-bold tracking-[-0.02em] max-[380px]:text-[28px] max-[380px]:leading-[30px]">
            {name[0]}
            <br />
            {name[1]}
          </span>
          <span className="mt-[7px] block leading-6 max-[380px]:text-sm max-[380px]:leading-5">
            {about}
          </span>
          <span className="mt-auto block min-h-10">{tag}</span>
        </span>
      </span>
      <span className="absolute top-6 right-8">{arrow}</span>
    </SystemLink>
  );
}
