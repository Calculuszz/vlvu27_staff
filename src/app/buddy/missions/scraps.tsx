/** Which scrap of the picture, how far it flies, how large it is, how it turns. */
const scraps = [
  [0, -118, -58, 28, -150],
  [4, -84, -92, 27, 50],
  [1, -52, -112, 31, 170],
  [3, -14, -96, 24, -120],
  [2, 24, -118, 29, 140],
  [5, 52, -78, 25, -70],
  [0, 66, -34, 21, 190],
  [2, -132, -10, 22, 120],
  [1, -34, -52, 21, -200],
] as const;

/** Torn paper and small stickers that fly up from under a sticker, and fall. */
export const Scraps = () =>
  scraps.map(([picture, x, y, size, turn]) => (
    <span
      key={`${x} ${y}`}
      aria-hidden
      className="pointer-events-none absolute right-14 bottom-3 z-1 scrap"
      style={
        {
          width: size,
          height: size,
          backgroundPositionX: `${picture * 20}%`,
          "--x": `${x}px`,
          "--y": `${y}px`,
          "--turn": `${turn}deg`,
        } as React.CSSProperties
      }
    />
  ));
