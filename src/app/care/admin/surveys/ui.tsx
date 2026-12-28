import type { SurveyStatus } from "@/lib/surveys/data";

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

export function NoAccess() {
  return (
    <div className="max-w-xl p-7 surface-paper">
      <h1 className="text-[28px] leading-[44px] font-bold">หน้านี้สำหรับผู้ดูแล</h1>
      <p>บัญชีนี้ยังไม่มีสิทธิ์ ถ้าควรเข้าได้ ให้ผู้ดูแลระบบเพิ่มสิทธิ์ให้</p>
    </div>
  );
}
