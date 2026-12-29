// Each digit is 6 dots wide and 9 dots high.
const DIGITS = [
  ".####. ###### ##..## ##..## ##..## ##..## ##..## ###### .####.",
  "..##.. .###.. ####.. ..##.. ..##.. ..##.. ..##.. ###### ######",
  ".####. ###### ##..## ....## ...##. ..##.. .##... ###### ######",
  ".####. ###### ##..## ....## ..###. ....## ##..## ###### .####.",
  "...##. ..###. .####. ##.##. ##.##. ###### ###### ...##. ...##.",
  "###### ###### ##.... #####. ###### ....## ##..## ###### .####.",
  ".####. ###### ##.... #####. ###### ##..## ##..## ###### .####.",
  "###### ###### ....## ...##. ...##. ..##.. ..##.. .##... .##...",
  ".####. ###### ##..## ##..## .####. ##..## ##..## ###### .####.",
  ".####. ###### ##..## ##..## ###### .##### ....## ###### .####.",
];
const COLON = ".. .. ## ## .. ## ## .. ..";

/** The lit dots as one path, 3 units apart. */
function dots(seconds: number) {
  const [a, b] = String(seconds).padStart(2, "0");
  const signs = [0, 0, COLON, Number(a), Number(b)];
  let left = 0;
  let path = "";
  for (const sign of signs) {
    const rows = (typeof sign === "string" ? sign : DIGITS[sign]!).split(" ");
    rows.forEach((row, y) => {
      [...row].forEach((dot, x) => {
        if (dot === "#") path += `M${(left + x) * 3} ${y * 3}h2.5v2.5h-2.5z`;
      });
    });
    left += rows[0]!.length + 1;
  }
  return path;
}

/** A red desk clock that shows up to 59 seconds, as 00:59. Only a picture. */
export function DeskClock({ seconds }: { seconds: number }) {
  return (
    <svg
      viewBox="0 0 126 66"
      width={126}
      height={66}
      aria-hidden
      className="drop-shadow-[0_2px_2px_#3a223047]"
    >
      <path
        fill="#8f2317"
        d="M9 54h13v8a6.5 2.5 0 0 1-13 0zM92 54h13v8a6.5 2.5 0 0 1-13 0zM108 48h10v7a5 2 0 0 1-10 0z"
      />
      <path fill="#dd5140" d="M1 9 11 1h114l-10 8z" />
      <path fill="#a62c1e" d="m115 9 10-8v45l-10 10z" />
      <path fill="#c93a2a" d="M1 9h114v47H1z" />
      <path
        fill="#b33122"
        d="M36 4.2h9l-2 1.6h-9zM58 4.2h9l-2 1.6h-9zM80 4.2h9l-2 1.6h-9z"
      />
      <path fill="#17130f" d="M6 14h104v37H6z" />
      <path
        transform="translate(13.25 19.25)"
        d={dots(seconds)}
        className={
          seconds > 10
            ? "fill-[#ffd873]"
            : `fill-[#ff8066] ${seconds === 0 ? "[animation-iteration-count:4]! motion-safe:animate-pulse" : ""}`
        }
      />
    </svg>
  );
}
