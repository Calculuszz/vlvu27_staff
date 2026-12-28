import Image from "next/image";
import type { SurveyStatus } from "@/lib/surveys/data";

export const mainButton =
  "surface-label-main flex min-h-[58px] items-center justify-center gap-2 px-6 leading-6 font-bold disabled:opacity-60";
export const plainButton =
  "surface-label-plain flex min-h-[58px] items-center justify-center gap-2 px-6 leading-6 font-bold disabled:opacity-60";

export const statusLabels: Record<SurveyStatus, string> = {
  scheduled: "ยังไม่เปิด",
  open: "เปิดอยู่",
  closed: "ปิดแล้ว",
};

export function PageHeader({
  summary,
  children,
}: {
  summary?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div>
        <h1 className="text-[28px] leading-[48px] font-bold sm:text-[34px]">
          แบบสอบถาม{" "}
          <span className="font-head font-normal whitespace-nowrap">
            Mood Check
          </span>
        </h1>
        <p>{summary}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

const tagTones = {
  plain: "surface-slip",
  danger: "surface-slip-danger text-danger",
  ok: "surface-slip-mist text-ok",
};

export function Tag({
  tone = "plain",
  children,
}: {
  tone?: keyof typeof tagTones;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex min-h-[42px] shrink-0 items-center px-[17px] text-sm leading-[22px] font-bold ${tagTones[tone]}`}
    >
      {children}
    </span>
  );
}

/** A drop-down list with its label on top. */
export function Picker({
  label,
  value,
  options,
  className,
  onChange,
  disabled,
}: {
  label: string;
  className?: string;
  value: string;
  options: { value: string; name: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`relative flex flex-col gap-1 leading-6 font-bold ${className ?? ""}`}
    >
      {label}
      <select
        value={value}
        disabled={disabled}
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

export function ErrorText({ id, children }: React.ComponentProps<"p">) {
  return (
    <p
      id={id}
      className="flex items-start gap-1.5 self-start rounded-control bg-surface px-1.5 text-sm leading-[22px] text-danger"
    >
      <Image
        src="/icons/warning.svg"
        alt=""
        width={18}
        height={18}
        className="mt-0.5"
      />
      {children}
    </p>
  );
}

export function NoAccess() {
  return (
    <div className="max-w-xl p-7 surface-paper">
      <h1 className="text-[28px] leading-[44px] font-bold">หน้านี้สำหรับผู้ดูแล</h1>
      <p>บัญชีนี้ยังไม่มีสิทธิ์ ถ้าควรเข้าได้ ให้ผู้ดูแลระบบเพิ่มสิทธิ์ให้</p>
    </div>
  );
}
