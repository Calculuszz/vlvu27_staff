import { useState } from "react";
import { Dialog } from "@/components/dialog";
import { TextBox } from "@/components/text-box";
import { ErrorText, plainButton, quietButton } from "@/components/ui";
import { MAX_REASON } from "@/lib/announcements/schema";

/** Asks before an event is cancelled, which cannot be taken back. */
export function CancelDialog({
  title,
  busy,
  problem,
  onClose,
  onCancel,
}: {
  title: string;
  busy: boolean;
  problem?: string;
  onClose: () => void;
  onCancel: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog
      title="ยกเลิกกิจกรรมนี้ไหม"
      busy={busy}
      onClose={onClose}
      onSubmit={() => onCancel(reason)}
    >
      <p className="mt-2 mb-4 wrap-anywhere">
        <b>{title}</b> จะหายจากเพจเจอร์ Staff ยังเปิดดูได้และเห็นว่ายกเลิกแล้ว
        ยกเลิกแล้วเอากลับมาไม่ได้ ถ้านัดใหม่ให้ลงเป็นกิจกรรมใหม่
      </p>
      <TextBox
        label="เหตุผลที่ Staff จะเห็น (ไม่ใส่ก็ได้)"
        max={MAX_REASON}
        value={reason}
        readOnly={busy}
        onChange={(event) => setReason(event.target.value)}
      />
      <div role="alert" className="mt-3 flex empty:hidden">
        {problem && <ErrorText>{problem}</ErrorText>}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          autoFocus
          disabled={busy}
          className={plainButton}
          onClick={onClose}
        >
          ไม่ยกเลิก
        </button>
        <button type="submit" disabled={busy} className={quietButton}>
          {busy ? "กำลังยกเลิก…" : "ยืนยันยกเลิกกิจกรรม"}
        </button>
      </div>
    </Dialog>
  );
}
