"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Picker, quietButton } from "@/components/ui";
import {
  type Filter,
  filters,
  type Participation,
  visitText,
  type WeekParticipation,
} from "@/lib/participation/schema";
import { shortDay } from "@/lib/support/days";

function Weeks({
  weeks,
  total,
}: {
  weeks: WeekParticipation[];
  /** How many pairs a full bar stands for. */
  total: number;
}) {
  return (
    <section className="px-6 pt-[31px] pb-7 surface-paper">
      <h2 className="text-[21px] leading-8 font-bold">คู่ที่ทำภารกิจสำเร็จ</h2>
      {weeks.length === 0 ? (
        <p className="mt-2">ยังไม่มีภารกิจรายสัปดาห์ที่เปิดแล้ว</p>
      ) : (
        <ul className="mt-[9px]">
          {weeks.map(({ weekNo, pairs }) => (
            <li key={weekNo} className="flex h-[38px] items-center">
              <span className="w-[92px] shrink-0 text-[15px] leading-[22px] font-semibold sm:w-[126px]">
                สัปดาห์ที่ {weekNo}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                {/* The number keeps its own room, so the longest bar still fits. */}
                <span
                  aria-hidden
                  className="h-5 bg-accent"
                  style={{
                    width: `calc(min(100% - 4rem, 314px) * ${pairs / Math.max(1, total)})`,
                  }}
                />
                <strong className="whitespace-nowrap">{pairs} คู่</strong>
              </span>
            </li>
          ))}
        </ul>
      )}
      {weeks
        .filter(({ open }) => open)
        .map(({ weekNo, endsOn }) => (
          <p
            key={weekNo}
            className="mt-1 text-sm leading-[22px] text-ink-muted"
          >
            สัปดาห์ที่ {weekNo} ยังเปิดอยู่ถึง {shortDay(endsOn)}
          </p>
        ))}
    </section>
  );
}

const nameOf = ({ people }: Participation) =>
  people.map(({ name }) => name).join(" กับ ");

const cell = "border-b border-line pt-[11px] pr-2 pb-[9px] pl-4 align-top";

export function ParticipationBoard({
  pairs,
  weeks,
  today,
}: {
  pairs: Participation[];
  weeks: WeekParticipation[];
  today: string;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [department, setDepartment] = useState("");
  const table = useRef<HTMLDivElement>(null);

  if (pairs.length === 0) {
    return (
      <div className="mt-4 max-w-[634px] px-7 py-6 surface-paper sm:-mx-2.5">
        <p>ยังไม่มีคู่ จับคู่ก่อน แล้วการเข้าร่วมของแต่ละคู่จะขึ้นที่นี่</p>
        <Link href="/buddy/admin/pairs" className={`${quietButton} mt-1 -ml-3`}>
          ไปหน้าจัดการคู่
        </Link>
      </div>
    );
  }

  const never = pairs.filter(filters.never.keeps).length;
  const departments = [
    ...new Set(
      pairs.flatMap(({ people }) =>
        people.flatMap((person) => person.department ?? []),
      ),
    ),
  ].sort((a, b) => a.localeCompare(b, "th"));
  const shown = pairs.filter(
    (pair) =>
      filters[filter].keeps(pair) &&
      (!department ||
        pair.people.some((person) => person.department === department)),
  );

  return (
    <>
      <div className="mt-4 grid items-start gap-x-[30px] gap-y-6 sm:mr-[-5px] sm:ml-2 xl:mt-[21px] xl:grid-cols-[minmax(0,577px)_minmax(0,356px)]">
        <Weeks weeks={weeks} total={pairs.length} />
        <section
          aria-label="คู่ที่ยังไม่เคยทำภารกิจสำเร็จ"
          className="px-9 pt-[42px] pb-[26px] surface-paper-sun xl:min-h-[228px] xl:-rotate-[1.5deg]"
        >
          <p className="leading-10">
            <span className="font-head text-[58px] font-bold">{never}</span> คู่
          </p>
          <p className="mt-3.5">ยังไม่เคยทำภารกิจสำเร็จเลย</p>
          {never > 0 && (
            <button
              type="button"
              className={`${quietButton} mt-3`}
              onClick={() => {
                setFilter("never");
                setDepartment("");
                table.current?.focus();
              }}
            >
              ดูรายชื่อ
            </button>
          )}
        </section>
      </div>
      <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-3">
        <Picker
          label="แสดง"
          className="w-full sm:w-[290px]"
          value={filter}
          options={Object.entries(filters).map(([value, { name }]) => ({
            value,
            name,
          }))}
          onChange={(value) => setFilter(value as Filter)}
        />
        <Picker
          label="ฝ่าย"
          className="w-full sm:w-[230px]"
          value={department}
          options={[
            { value: "", name: "ทุกฝ่าย" },
            ...departments.map((name) => ({ value: name, name })),
          ]}
          onChange={setDepartment}
        />
        <p role="status" className="sm:pb-3">
          {(filter !== "all" || department) && `เจอ ${shown.length} คู่`}
        </p>
      </div>
      <div className="mt-3 px-3 pt-3 pb-[17px] surface-paper sm:-mx-[9px] sm:px-[15px]">
        {/* Only this scrolls on a narrow screen, not the page. */}
        <div
          ref={table}
          role="region"
          aria-label="การเข้าร่วมของแต่ละคู่"
          tabIndex={0}
          className="overflow-x-auto rounded-control"
        >
          <table className="w-full min-w-[640px] table-fixed text-left leading-[26px]">
            <thead>
              <tr className="*:border-b-2 *:border-ink *:pt-4 *:pb-2 *:pl-4 *:font-bold">
                <th scope="col" className="w-[34%]">
                  คู่
                </th>
                <th scope="col" className="w-[22%]">
                  ภารกิจที่สำเร็จ
                </th>
                <th scope="col" className="w-[14%]">
                  คะแนน
                </th>
                <th scope="col">เข้าเว็บล่าสุด</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((pair) => (
                <tr key={pair.id} className="last:*:border-0">
                  <th scope="row" className={`${cell} font-bold wrap-anywhere`}>
                    {nameOf(pair)}
                    {!pair.talked && (
                      <span className="block text-sm leading-[22px] font-medium text-ink-muted">
                        ยังไม่เคยคุยกันในแชท
                      </span>
                    )}
                  </th>
                  <td className={cell}>
                    {pair.done} จาก {pair.total}
                  </td>
                  <td className={cell}>{pair.score}</td>
                  <td className={`${cell} wrap-anywhere`}>
                    {visitText(pair, today)}
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 pt-[11px]">
                    ไม่มีคู่แบบที่เลือก
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
