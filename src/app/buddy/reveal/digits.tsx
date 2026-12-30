import { PixelArt } from "@/components/pixel-art";

const DIGITS = [
  "### #.# #.# #.# ###",
  ".#. ##. .#. .#. ###",
  "### ..# ### #.. ###",
  "### ..# ### ..# ###",
  "#.# #.# ### ..# ..#",
  "### #.. ### ..# ###",
  "### #.. ### #.# ###",
  "### ..# ..# .#. .#.",
  "### #.# ### #.# ###",
  "### #.# ### ..# ###",
].map((digit) => digit.split(" "));

/** A number made of squares, never wider than `width`. Only a picture. */
export function PixelNumber({
  value,
  side,
  width,
}: {
  value: number;
  /** Of one square. */
  side: number;
  width: number;
}) {
  const digits = [...String(value)].map((digit) => DIGITS[Number(digit)]!);
  const art = [0, 1, 2, 3, 4].map((row) =>
    digits.map((digit) => digit[row]).join("."),
  );
  return (
    <PixelArt
      color="#8e6a98"
      art={art}
      side={Math.min(side, Math.floor(width / art[0]!.length))}
      className="stroke-[#fffbef]"
    />
  );
}

/** For what nobody knows yet. */
export const PixelQuestion = ({ side }: { side: number }) => (
  <PixelArt
    color="#8e6a98"
    art={[".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."]}
    side={side}
    className="stroke-[#fffbef]"
  />
);
