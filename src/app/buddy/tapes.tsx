import { Cassette } from "@/components/cassette";
import type { MyMission, NextMission } from "@/lib/missions/mine";

const SHOWN = 4;

/** The cassettes of the latest weeks, and a faded one for the week to come. */
export function Tapes({
  missions,
  next,
}: {
  missions: MyMission[];
  next?: NextMission;
}) {
  const weeks = missions
    .filter(({ kind }) => kind === "weekly")
    .map(({ weekNo, byMe, byPartner }) => ({
      weekNo: Number(weekNo),
      byMe,
      byPartner,
      open: true,
    }))
    .toSorted((a, b) => a.weekNo - b.weekNo);
  if (weeks.length === 0) return null;
  const tapes = [
    ...weeks,
    ...(next
      ? [{ weekNo: next.weekNo, byMe: false, byPartner: false, open: false }]
      : []),
  ].slice(-SHOWN);
  return (
    <section className="mt-[10.6px]">
      <h2 className="text-[21px] leading-8 font-bold">เทปของคู่คุณ</h2>
      <p className="text-sm leading-[22px] text-ink-muted">
        ครบสองล้อคือทำสำเร็จทั้งคู่
      </p>
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {tapes.map(({ weekNo, byMe, byPartner, open }) => (
          <li
            key={weekNo}
            className={`text-center text-sm leading-[22px] ${open ? "" : "text-ink-muted"}`}
          >
            <span className={`mb-[2.1px] block ${open ? "" : "opacity-50"}`}>
              <Cassette me={byMe} partner={byPartner} />
            </span>
            สัปดาห์ {weekNo}
            <span className="sr-only">
              {!open
                ? " ยังไม่เปิด"
                : byMe && byPartner
                  ? " สำเร็จทั้งคู่"
                  : byMe
                    ? " คุณยืนยันแล้ว คู่ยังไม่ยืนยัน"
                    : byPartner
                      ? " คู่ยืนยันแล้ว คุณยังไม่ยืนยัน"
                      : " ยังไม่มีใครยืนยัน"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
