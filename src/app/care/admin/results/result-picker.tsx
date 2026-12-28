"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";

function Picker({
  label,
  value,
  options,
  className,
  onChange,
}: {
  label: string;
  className: string;
  value: string;
  options: { value: string; name: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label
      className={`relative flex flex-col gap-1 leading-6 font-bold ${className}`}
    >
      {label}
      <select
        value={value}
        className="min-h-[54px] w-full appearance-none surface-outline bg-surface pr-10 pl-3.5 font-medium text-ellipsis outline-none"
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.name}
          </option>
        ))}
      </select>
      <Image
        src="/icons/caret-right.svg"
        alt=""
        width={18}
        height={18}
        className="pointer-events-none absolute right-4 bottom-[18px] rotate-90"
      />
    </label>
  );
}

export function ResultPicker({
  rounds,
  round,
  departments,
  department,
}: {
  rounds: number[];
  round: number;
  /** The departments that can be shown in this round. */
  departments: string[];
  /** Empty for everyone. */
  department: string;
}) {
  const router = useRouter();
  function open(round: string, department: string) {
    const query = new URLSearchParams({ round });
    if (department) query.set("department", department);
    router.push(`/care/admin/results?${query}`);
  }

  return (
    <>
      {departments.length > 0 && (
        <Picker
          label="ฝ่าย"
          className="w-[260px]"
          value={department}
          options={[
            { value: "", name: "ภาพรวมทุกฝ่าย" },
            ...departments.map((name) => ({ value: name, name })),
          ]}
          onChange={(value) => open(String(round), value)}
        />
      )}
      <Picker
        label="รอบ"
        className="w-[171px]"
        value={String(round)}
        options={rounds.map((number) => ({
          value: String(number),
          name: `รอบที่ ${number}`,
        }))}
        onChange={(value) => open(value, department)}
      />
    </>
  );
}
