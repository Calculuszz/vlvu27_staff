"use client";

import { useState, useTransition } from "react";
import { preload } from "react-dom";
import { type Foods, FoodsField, withTyped } from "@/components/foods-field";
import { SendButton } from "@/components/send-button";
import { SessionExpired } from "@/components/session-expired";
import { signedOut } from "@/lib/staff/messages";
import { saveFoods } from "./actions";

export function FoodsForm({ saved }: { saved: string[] }) {
  const [foods, setFoods] = useState<Foods>({ list: saved, text: "" });
  const [problem, setProblem] = useState<string>();
  const [done, setDone] = useState(false);
  const [saving, startSaving] = useTransition();

  // Shown when the connection drops, which is too late to fetch it.
  preload("/icons/warning.svg", { as: "image" });

  function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const list = withTyped(foods);
    // The box already says that there are too many.
    if (!list) return;
    setFoods({ list, text: "" });
    setDone(false);
    startSaving(async () => {
      const refused = await saveFoods(list).catch(
        () => "เน็ตหลุดระหว่างบันทึก ที่ใส่ไว้ยังอยู่ครบ กดบันทึกอีกครั้งได้เลย",
      );
      // Together with the end of saving, when the buttons work again.
      startSaving(() => {
        setProblem(refused);
        setDone(!refused);
      });
    });
  }

  return (
    <>
      <form
        noValidate
        onSubmit={save}
        className="mt-[21px] flex flex-1 flex-col"
      >
        <FoodsField
          value={foods}
          disabled={saving}
          onChange={(value) => {
            setFoods(value);
            setDone(false);
          }}
        />
        <div className="mt-auto pt-8 pb-4">
          <p role="status" className="mb-2 text-center font-bold empty:hidden">
            {done && "บันทึกแล้ว"}
          </p>
          <div role="alert" className="mb-3 empty:hidden">
            {problem && problem !== signedOut && (
              <div className="surface-outline bg-danger-soft p-3 text-[15px] leading-[23px] [border-image-source:url(/textures/outline-error.png)]!">
                <p className="text-base leading-7 font-bold">ยังบันทึกไม่สำเร็จ</p>
                <p>{problem}</p>
              </div>
            )}
          </div>
          <SendButton sending={saving} done={done} sendingText="กำลังบันทึก…">
            บันทึก
          </SendButton>
        </div>
      </form>
      {/* Not in the form, because it has a form of its own. */}
      {problem === signedOut && (
        <SessionExpired onClose={() => setProblem(undefined)} />
      )}
    </>
  );
}
