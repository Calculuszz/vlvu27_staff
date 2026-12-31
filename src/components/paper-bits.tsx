/** Paper that flies out of one place: the color, and how far to go. */
const bits: [string, number, number][] = [
  ["#d9553e", -170, -60],
  ["#a585ae", -120, -130],
  ["#f3c453", -60, -150],
  ["#5fa39f", 20, -160],
  ["#d9553e", 80, -140],
  ["#a585ae", 140, -100],
  ["#f3c453", 170, -30],
  ["#5fa39f", -160, 50],
  ["#f3c453", -110, 120],
  ["#a585ae", 160, 70],
  ["#d9553e", 110, 130],
  ["#5fa39f", -20, 150],
];

/** Bits of paper that fly apart once. The class says where from. */
export const PaperBits = ({ className }: { className: string }) =>
  bits.map(([color, x, y]) => (
    <span
      key={`${x} ${y}`}
      aria-hidden
      className={`pointer-events-none absolute size-3 reveal-bit ${className}`}
      style={
        {
          background: color,
          "--x": `${x}px`,
          "--y": `${y}px`,
        } as React.CSSProperties
      }
    />
  ));
