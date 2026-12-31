import Image from "next/image";
import { imageUrl } from "@/lib/surveys/image-url";
import type { Level, QuestionResult, TrendPoint } from "@/lib/surveys/results";
import type { Question } from "@/lib/surveys/schema";

/** Columns for a question that runs from low to high. */
export function Columns({
  levels,
  counts,
}: {
  levels: Level[];
  counts: QuestionResult["counts"];
}) {
  const most = Math.max(1, ...Object.values(counts));
  return (
    <ul
      className={`grid auto-cols-fr grid-flow-col gap-x-1 gap-y-1.5 px-1 pt-6 ${levels[0]?.image ? "grid-rows-[repeat(3,auto)]" : "grid-rows-[repeat(2,auto)]"}`}
    >
      {levels.map(({ key, label, image }) => {
        const count = counts[key] ?? 0;
        return (
          <li
            key={key}
            // The rows are shared, so a name of two lines does not lift its column.
            className={`grid min-w-0 grid-rows-subgrid justify-items-center text-center ${image ? "row-span-3" : "row-span-2"}`}
          >
            <span className="-row-start-2 max-w-full text-sm leading-5 font-semibold wrap-break-word">
              {label}
            </span>
            {image && (
              <Image
                src={imageUrl(image)}
                alt=""
                loading="eager"
                width={28}
                height={58}
                className="row-start-2 h-[58px] w-auto"
              />
            )}
            <span className="row-start-1 flex w-full flex-col-reverse items-center gap-1.5 self-end">
              <span
                aria-hidden
                className="w-full max-w-11 rounded-t bg-accent"
                style={{ height: (count / most) * 108 }}
              />
              <strong className="whitespace-nowrap">
                {count}
                <span className={levels.length > 5 ? "sr-only" : ""}> คน</span>
              </strong>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Rows for options that have no order. */
export function Rows({
  options,
  counts,
}: {
  options: Extract<Question, { type: "image" | "choice" }>["options"];
  counts: QuestionResult["counts"];
}) {
  const most = Math.max(1, ...Object.values(counts));
  return (
    <ul className="flex flex-col gap-3">
      {options.map((option) => {
        const count = counts[option.id] ?? 0;
        return (
          <li key={option.id} className="flex items-center gap-3">
            <span className="flex w-2/5 shrink-0 items-center gap-2 text-[15px] leading-[22px] font-semibold">
              {"image" in option && (
                <Image
                  src={imageUrl(option.image)}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="size-12 shrink-0 object-contain"
                />
              )}
              <span className="min-w-0 wrap-break-word">{option.label}</span>
            </span>
            <span className="flex min-w-0 flex-1 items-center gap-2.5">
              {/* The number keeps its own room, so the longest bar still fits. */}
              <span
                aria-hidden
                className="h-5 rounded-r bg-accent"
                style={{ width: `calc((100% - 4rem) * ${count / most})` }}
              />
              <strong className="whitespace-nowrap">{count} คน</strong>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const shown = (average: number) => average.toFixed(1);

/** The average of one question, round by round. */
export function Trend({
  points,
  levels,
  current,
}: {
  points: TrendPoint[];
  levels: Level[];
  current: number;
}) {
  const max = levels.length;
  const left = (index: number) => ((index + 0.5) / points.length) * 100;
  const top = (value: number) => ((max - value) / (max - 1)) * 100;
  // A round without a result leaves a gap instead of a line drawn across it.
  const lines = points.slice(1).flatMap(({ average }, index) => {
    const before = points[index]!.average;
    if (average === null || before === null) return [];
    return [{ index, from: top(before), to: top(average) }];
  });

  return (
    <>
      <div aria-hidden className="flex gap-3 pt-8">
        <ol className="relative h-44 w-8 shrink-0 text-sm font-semibold">
          {levels.map(({ key, value, image }) => (
            <li
              key={key}
              className="absolute inset-x-0 flex -translate-y-1/2 justify-center"
              style={{ top: `${top(value)}%` }}
            >
              {image ? (
                <Image
                  src={imageUrl(image)}
                  alt=""
                  loading="eager"
                  width={17}
                  height={36}
                  className="h-9 w-auto"
                />
              ) : (
                value
              )}
            </li>
          ))}
        </ol>
        <div className="min-w-0 flex-1">
          <div className="relative h-44">
            {levels.map(({ key, value }) => (
              <span
                key={key}
                className="absolute inset-x-0 h-px bg-line"
                style={{ top: `${top(value)}%` }}
              />
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full overflow-visible"
            >
              {lines.map(({ index, from, to }) => (
                <line
                  key={index}
                  x1={left(index)}
                  y1={from}
                  x2={left(index + 1)}
                  y2={to}
                  vectorEffect="non-scaling-stroke"
                  className="stroke-accent-press stroke-2"
                />
              ))}
            </svg>
            {points.map(
              ({ round, average }, index) =>
                average !== null && (
                  <span
                    key={round}
                    className="absolute size-3 -translate-1/2 rounded-full bg-accent-press ring-2 ring-surface"
                    style={{ left: `${left(index)}%`, top: `${top(average)}%` }}
                  >
                    <strong className="absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 rounded-control bg-surface px-1 leading-6">
                      {shown(average)}
                    </strong>
                  </span>
                ),
            )}
          </div>
          <ol className="mt-6 flex text-center text-sm leading-5">
            {points.map(({ round, responses, average }) => (
              <li key={round} className="min-w-0 flex-1 px-0.5">
                <span
                  className={`block ${round === current ? "font-bold underline underline-offset-4" : "font-semibold"}`}
                >
                  รอบ {round}
                </span>
                <span className="block text-ink-muted">
                  {responses === null
                    ? "ไม่มีผล"
                    : average === null
                      ? "ไม่มีผลข้อนี้"
                      : `${responses} คน`}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <table className="sr-only">
        <caption>ค่าเฉลี่ยแต่ละรอบ จาก 1 ถึง {max}</caption>
        <thead>
          <tr>
            <th scope="col">รอบ</th>
            <th scope="col">ค่าเฉลี่ย</th>
            <th scope="col">ผู้ตอบ</th>
          </tr>
        </thead>
        <tbody>
          {points.map(({ round, responses, average }) => (
            <tr key={round}>
              <th scope="row">รอบที่ {round}</th>
              <td>{average === null ? "ไม่มีผล" : shown(average)}</td>
              <td>{responses === null ? "ไม่มีผล" : `${responses} คน`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
