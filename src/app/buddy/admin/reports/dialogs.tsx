import { Dialog } from "@/components/dialog";
import { HelpLine } from "@/components/state-screen";
import { ErrorText, mainButton, plainButton } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import type { MessageReport, ReportReview } from "@/lib/message-reports/schema";

type Decision = ReportReview["decision"];

/** What the button says, and what happens to the message. */
export function choiceOf(decision: Decision, status: MessageReport["status"]) {
  if (decision === "hidden") {
    return {
      button: "ซ่อนข้อความนี้",
      title: "ซ่อนข้อความนี้ไหม",
      effects: [
        "ทั้งสองคนในคู่จะอ่านข้อความนี้ไม่ได้",
        "ทั้งสองคนจะเห็นว่าข้อความถูกซ่อนหลัง Admin ตรวจแล้ว",
      ],
      done: "ซ่อนแล้ว ทั้งสองคนอ่านข้อความนี้ไม่ได้อีก",
    };
  }
  return status === "hidden"
    ? {
        button: "เลิกซ่อน",
        title: "เลิกซ่อนข้อความนี้ไหม",
        effects: ["ทั้งสองคนในคู่จะกลับมาอ่านข้อความนี้ได้"],
        done: "เลิกซ่อนแล้ว ทั้งสองคนกลับมาอ่านข้อความนี้ได้",
      }
    : {
        button: "ไม่พบปัญหา",
        title: "ข้อความนี้ไม่มีปัญหาใช่ไหม",
        effects: [
          "คนที่รายงานจะกลับมาเห็นข้อความนี้ตามปกติ",
          "ระบบไม่บอกคนส่งว่าเคยถูกรายงาน",
        ],
        done: "ปิดเรื่องแล้ว คนที่รายงานกลับมาเห็นข้อความนี้",
      };
}

export function ConfirmDialog({
  decision,
  status,
  busy,
  problem,
  onConfirm,
  onClose,
}: {
  decision: Decision;
  status: MessageReport["status"];
  busy: boolean;
  problem?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { button, title, effects } = choiceOf(decision, status);
  return (
    <Dialog
      title={title}
      busy={busy}
      roomy
      onClose={onClose}
      onSubmit={onConfirm}
    >
      <ul className="mt-3 list-disc pl-[22px] leading-[29px]">
        {effects.map((effect) => (
          <li key={effect}>{effect}</li>
        ))}
        <li>เปลี่ยนใจทีหลังได้ โดยเลือกข้อความนี้จากตาราง</li>
      </ul>
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          disabled={busy}
          className={plainButton}
          onClick={onClose}
        >
          ยังไม่ตัดสิน
        </button>
        <button type="submit" disabled={busy} className={mainButton}>
          {busy ? "กำลังบันทึก…" : button}
        </button>
      </div>
    </Dialog>
  );
}

/** The app sends nothing to HR, so this says how to reach them. */
export function HrDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="ส่งต่อให้ HR"
      busy={false}
      roomy
      onClose={onClose}
      onSubmit={onClose}
    >
      <p className="mt-3">
        เว็บยังส่งเรื่องให้ HR เองไม่ได้ ให้ติดต่อ HR ที่ดูแล Mental Health โดยตรง
        แล้วบอกวันที่และเหตุผลที่ถูกรายงาน
      </p>
      {hrContact && (
        <a
          href={hrContact.href}
          className="mt-1 flex min-h-11 items-center underline"
        >
          {hrContact.label}
        </a>
      )}
      <p className="mt-3 font-bold">ถ้ามีคนอาจทำร้ายตัวเอง อย่ารอ HR</p>
      <HelpLine />
      <div className="mt-5 flex justify-end">
        <button type="submit" className={mainButton}>
          เข้าใจแล้ว
        </button>
      </div>
    </Dialog>
  );
}
