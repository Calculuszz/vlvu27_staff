import Image from "next/image";
import { sticker } from "@/components/ui";
import { prize } from "@/lib/leaderboard/prize";
import { type LeaderboardRow, names, TOP } from "@/lib/leaderboard/schema";
import { points } from "@/lib/missions/schema";
import { bangkokDay, shortDay } from "@/lib/support/days";

/** The first in the middle, the second on the left and the third on the right. */
const places = [
  "order-2 surface-paper-coral pt-[64px]",
  "order-1 mt-[11px] surface-paper-lilac pt-[65px]",
  "order-3 mt-[26px] surface-paper-blush pt-[66px]",
];

const crayon = "bg-[url(/textures/highlight.png)] bg-size-[100%_100%]";

const Rank = ({ rank }: { rank: number }) => (
  <>
    <span className="sr-only">อันดับ </span>
    {rank}
  </>
);

const Score = ({ score }: { score: number }) => (
  <>
    {score}
    <span className="sr-only"> คะแนน</span>
  </>
);

const Mine = () => <span className="sr-only">คู่ของคุณ </span>;

function Podium({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <ol className="-mx-6 mt-[30px] flex justify-center">
      {rows.map((row, index) => {
        const [buddy, budder] = names(row);
        return (
          <li
            key={index}
            className={`relative -mx-[16.6px] w-[calc(32.6%+33.2px)] max-w-[190px] px-6 pb-[22px] text-center text-[15px] leading-[26.3px] font-semibold ${places[index]}`}
          >
            <div className="absolute -top-[27px] left-1/2 ml-0.5 w-[82px] -translate-x-1/2 idle-twinkle">
              <Image
                src="/star.png"
                alt=""
                width={220}
                height={218}
                loading="eager"
                className={`${sticker} w-full -rotate-6`}
              />
              <p className="absolute inset-0 top-[5px] grid place-content-center font-head text-[28px] font-bold">
                <span>
                  <Rank rank={row.rank} />
                </span>
              </p>
            </div>
            <p className="font-head text-[38px] font-bold">
              <Score score={row.score} />
            </p>
            <p className={`mt-2.5 wrap-anywhere ${row.my_role ? crayon : ""}`}>
              {row.my_role && <Mine />}
              <span className="block">{buddy}</span>{" "}
              <span className="block">กับ</span>{" "}
              <span className="block">{budder}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ row }: { row: LeaderboardRow }) {
  const [buddy, budder] = names(row);
  const mine = row.my_role !== null;
  return (
    <li className="relative flex min-h-[73px] items-center gap-2 border-t-[1.5px] border-[#a9c1cc] px-[18px] py-2">
      {mine && (
        <span aria-hidden className="absolute inset-0">
          <span className="absolute inset-x-1.5 top-0.5 bottom-[5px] rounded-[3px] bg-[#fdefcb]" />
          <span
            className={`absolute inset-x-1.5 bottom-[5px] h-[50px] opacity-70 ${crayon}`}
          />
        </span>
      )}
      <span className="relative w-9 shrink-0 text-center font-head text-[21px] leading-8 font-bold">
        <Rank rank={row.rank} />
      </span>
      <span className="relative min-w-0 flex-1 text-[15px] leading-[23px] wrap-anywhere">
        {mine && <Mine />}
        {buddy} <span className={mine ? "block" : ""}>กับ {budder}</span>
      </span>
      <span className="relative shrink-0 font-head text-[21px] leading-8 font-bold">
        <Score score={row.score} />
      </span>
    </li>
  );
}

function Banner({
  row,
  paired,
}: {
  row?: LeaderboardRow;
  /** Whether the visitor has a pair at all. */
  paired: boolean;
}) {
  return (
    <div className="-mx-6 -mt-7 grid min-h-[138px] grid-cols-[238fr_152fr] items-start">
      <div className="relative pt-[15px] pl-[22px]">
        <div
          aria-hidden
          className="absolute -top-[13px] right-0.5 -left-[34px] h-[145px] -rotate-3 surface-paper-sun"
        />
        <h1 className="relative leading-6 font-medium">
          {row ? "คู่ของคุณอยู่" : "คู่ของคุณ"}{" "}
          <b
            className={`-mt-px block leading-[54px] ${row ? "text-[40px]" : "text-[28px]"}`}
          >
            {row ? (
              <>
                อันดับ <span className="font-head font-bold">{row.rank}</span>
              </>
            ) : paired ? (
              "ยังไม่มีอันดับ"
            ) : (
              "รอ HR จับคู่"
            )}
          </b>
        </h1>
      </div>
      <p className="pt-[22px] pr-3 text-sm leading-[22px]">
        รางวัลอันดับ 1{" "}
        <b className="block text-base leading-6 wrap-anywhere">
          {prize ?? "รอ HR ประกาศ"}
        </b>
      </p>
    </div>
  );
}

/** The published ranking, which stands still until the next meeting. */
export function Ranking({
  rows,
  myRole,
}: {
  rows: LeaderboardRow[];
  /** What the visitor is in the pair to look at. Missing without a pair. */
  myRole?: "buddy" | "budder";
}) {
  const top = rows.filter(({ rank }) => rank <= TOP);
  const rest = top.slice(3);
  const mineBelow = rows.filter(({ rank }) => rank > TOP);
  return (
    <>
      <Banner
        row={rows.find(({ my_role }) => myRole && my_role === myRole)}
        paired={Boolean(myRole)}
      />
      <Podium rows={top.slice(0, 3)} />
      {rest.length + mineBelow.length > 0 && (
        <div className="-mx-3.5 mt-[21px] pt-[62px] pb-[18px] surface-page">
          {rest.length > 0 && (
            <ol>
              {rest.map((row, index) => (
                <Row key={index} row={row} />
              ))}
            </ol>
          )}
          {mineBelow.length > 0 && (
            <>
              <p className="border-t-[1.5px] border-[#a9c1cc] px-[27px] py-2 text-sm leading-[22px]">
                คู่ของคุณอยู่ถัดจาก {TOP} อันดับแรก
              </p>
              <ol>
                {mineBelow.map((row, index) => (
                  <Row key={index} row={row} />
                ))}
              </ol>
            </>
          )}
        </div>
      )}
      <p className="mt-[9px] text-sm leading-[22px] text-ink-muted">
        คู่ที่คะแนนเท่ากันได้อันดับเดียวกัน
        <br />
        อัปเดตในสัปดาห์ที่มีประชุมสามัญ ล่าสุด{" "}
        {shortDay(bangkokDay(rows[0]!.published_at))}
      </p>
      <details className="-mx-3.5 mt-4 px-7 py-3.5 surface-paper">
        <summary className="min-h-11 cursor-pointer content-center font-bold">
          ได้คะแนนยังไง
        </summary>
        <ul className="pb-2 text-[15px] leading-[26px]">
          <li>ภารกิจประจำสัปดาห์ที่ยืนยันครบสองคน {points.weekly} คะแนน</li>
          <li>ทำต่อเนื่องจากสัปดาห์ก่อน เพิ่มอีก {points.streak} คะแนน</li>
          <li>ภารกิจพิเศษจาก HR {points.special} คะแนน</li>
        </ul>
      </details>
    </>
  );
}
