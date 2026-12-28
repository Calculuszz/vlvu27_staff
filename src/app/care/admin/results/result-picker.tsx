"use client";

import { useRouter } from "next/navigation";
import { Picker } from "@/components/ui";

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
