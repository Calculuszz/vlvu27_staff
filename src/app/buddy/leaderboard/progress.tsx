import Image from "next/image";
import Link from "next/link";
import { RollingPoints } from "@/components/rolling";
import { quietButton, sticker } from "@/components/ui";
import { missionsHref } from "@/lib/missions/mine";
import {
  progressOf,
  type ProgressRow,
  type Week,
} from "@/lib/missions/progress";

/** As many as fit next to each other on a small phone. */
const IN_A_ROW = 8;

/** Each looks different without its color too. */
const marks: Record<Week["state"], React.ReactNode> = {
  done: (
    <Image
      src="/star.png"
      alt=""
      width={220}
      height={218}
      className={`${sticker} w-[34px]`}
    />
  ),
  missed: (
    <Image src="/cross.svg" alt="" width={23} height={28} className="h-7" />
  ),
  open: <Image src="/textures/crayon-ring.png" alt="" width={28} height={28} />,
};

const said = ({ weekNo, state, points }: Week) =>
  `สัปดาห์ที่ ${weekNo} ${
    state === "done"
      ? `สำเร็จ ได้ ${points} คะแนน`
      : state === "open"
        ? "กำลังเปิดอยู่"
        : "ไม่สำเร็จ"
  }`;

const slot = "grid size-9 place-items-center";

/** A place on the card for a week that has not come yet. */
const Blank = () => (
  <li aria-hidden className="flex flex-col items-center pt-[22px]">
    <span className={slot}>
      <span className="size-1.5 rounded-full bg-line-strong/50" />
    </span>
  </li>
);

const Mark = ({ week, index }: { week: Week; index: number }) => (
  <li className="text-center text-sm leading-[22px]">
    <span className="sr-only">{said(week)}</span>
    <span aria-hidden className="flex flex-col items-center">
      {week.weekNo}
      <span
        className={`${slot} motion-safe:animate-fill-in`}
        // One after another, and never long to wait for.
        style={{ animationDelay: `${0.4 + Math.min(index, 15) * 0.09}s` }}
      >
        {marks[week.state]}
      </span>
      <b className="h-[22px]">{week.points > 0 && `+${week.points}`}</b>
    </span>
  </li>
);

const Figure = ({
  label,
  value,
  unit,
}: {
  label: string;
  value: React.ReactNode;
  unit: string;
}) => (
  <div className="flex-1">
    <dt className="text-sm leading-[22px]">{label}</dt>
    <dd className="leading-9 font-bold">
      <span className="font-head text-[28px] font-bold">{value}</span> {unit}
    </dd>
  </div>
);

/**
 * What the pair has done, like a card with a star for each week. Counted now,
 * while the ranking above stands still between two meetings.
 */
export function Progress({
  rows,
  chat,
  ranked,
}: {
  rows: ProgressRow[];
  chat: string;
  /** There is a ranking above, which can have an older score. */
  ranked: boolean;
}) {
  const { weeks, streak, total, specials } = progressOf(rows);
  const blanks = weeks.length
    ? (IN_A_ROW - (weeks.length % IN_A_ROW)) % IN_A_ROW
    : IN_A_ROW;
  return (
    <section
      aria-labelledby="progress"
      className="-mx-3.5 mt-4 px-5 pt-5 pb-6 surface-paper"
    >
      <h2 id="progress" className="px-2 text-[21px] leading-8 font-bold">
        ความคืบหน้าของคู่คุณ
      </h2>
      <p aria-hidden className="mt-1.5 px-2 text-sm leading-[22px]">
        สัปดาห์ที่
      </p>
      <ol className="grid grid-cols-8 gap-y-2">
        {weeks.map((week, index) => (
          <Mark key={week.weekNo} week={week} index={index} />
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <Blank key={index} />
        ))}
      </ol>
      {weeks.length > 0 && (
        <ul
          aria-hidden
          className="mt-2 flex flex-wrap gap-x-4 px-2 text-sm leading-[22px] *:flex *:items-center *:gap-1.5 [&_img]:h-4 [&_img]:w-auto"
        >
          <li>{marks.done} สำเร็จ</li>
          <li>{marks.missed} ไม่สำเร็จ</li>
          <li>{marks.open} เปิดอยู่</li>
        </ul>
      )}
      {total > 0 ? (
        <>
          <dl className="mt-3.5 flex gap-3 px-2">
            <Figure
              label="คะแนนสะสม"
              value={<RollingPoints value={total} name={chat} />}
              unit="คะแนน"
            />
            <Figure label="ทำต่อเนื่อง" value={streak} unit="สัปดาห์" />
          </dl>
          <div className="mt-1.5 px-2 text-sm leading-[22px] text-ink-muted">
            {specials.count > 0 && (
              <p>
                รวมภารกิจพิเศษ {specials.count} ภารกิจ {specials.points} คะแนน
              </p>
            )}
            {ranked && <p>อันดับใช้คะแนนของวันที่อัปเดตล่าสุด</p>}
          </div>
        </>
      ) : (
        <div className="mt-3 px-2">
          <p>ทำครบสองคนเมื่อไร ได้ดาวดวงแรก</p>
          <Link
            href={missionsHref({ chat })}
            className={`${quietButton} -ml-3`}
          >
            ดูภารกิจ
          </Link>
        </div>
      )}
    </section>
  );
}
