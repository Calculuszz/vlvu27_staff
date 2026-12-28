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

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-[42px] shrink-0 items-center px-[17px] text-sm leading-[22px] font-bold surface-slip">
      {children}
    </span>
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
