export type Pixels = { color: string; art: string[] };

const outline = [
  ".##.##.",
  "#..#..#",
  "#.....#",
  ".#...#.",
  "..#.#..",
  "...#...",
];
const filled = [
  ".##.##.",
  "#######",
  "#######",
  ".#####.",
  "..###..",
  "...#...",
];
export const heart: Pixels = { color: "#d9553e", art: outline };
export const smallHeart: Pixels = { color: "#a585ae", art: filled };
export const stepDone: Pixels = { color: "#d9553e", art: filled };
export const stepLeft: Pixels = { color: "#c9a9a6", art: outline };
export const question: Pixels = {
  color: "#a585ae",
  art: [
    ".####.",
    "##..##",
    "....##",
    "...##.",
    "..##..",
    "..##..",
    "......",
    "..##..",
  ],
};
export const smile: Pixels = {
  color: "#2f7f7a",
  art: [
    "..#...#..",
    "..#...#..",
    ".........",
    "#.......#",
    ".#.....#.",
    "..#####..",
  ],
};

/** A picture made of squares, each `side` pixels wide. */
export function PixelArt({
  color,
  art,
  side = 10,
  className = "",
}: Pixels & { side?: number; className?: string }) {
  return (
    <svg
      aria-hidden
      fill={color}
      width={art[0].length * side}
      height={art.length * side}
      className={`overflow-visible ${className}`}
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
