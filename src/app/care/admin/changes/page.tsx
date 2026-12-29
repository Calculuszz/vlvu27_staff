import type { Metadata } from "next";
import { Suspense } from "react";
import { listChanges } from "@/lib/changes/data";
import { isAdmin } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";

import { ChangesBoard } from "./board";

export const metadata: Metadata = {
  title: "ลง You Said, We Did | Vid Luv Vid U",
};

const header = (
  <header>
    <h1 className="font-head text-[28px] leading-[48px] font-bold sm:text-[34px]">
      You Said, We Did
    </h1>
    <p>สรุปว่าฟังเรื่องอะไร และเปลี่ยนอะไรแล้ว</p>
  </header>
);

async function Changes() {
  if (!(await isAdmin("/care/admin/changes"))) return <NoAccess />;
  return <ChangesBoard header={header} items={await listChanges()} />;
}

export default function ChangesAdminPage() {
  return (
    <Suspense
      fallback={
        <>
          {header}
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        </>
      }
    >
      <Changes />
    </Suspense>
  );
}
