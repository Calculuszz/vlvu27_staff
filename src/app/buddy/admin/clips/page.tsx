import type { Metadata } from "next";
import { Suspense } from "react";
import { listAllClips } from "@/lib/clips/data";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { ClipsBoard } from "./board";

export const metadata: Metadata = {
  title: "จัดการ Vid Love Tok | Vid Luv Vid U",
};

async function AllClips() {
  if (!(await hasRole("buddy_admin", "/buddy/admin/clips")))
    return <NoAccess />;
  return <ClipsBoard items={await listAllClips()} />;
}

export default function ClipsAdminPage() {
  return (
    <>
      <header>
        <h1 className="font-head text-[28px] leading-[48px] sm:text-[34px]">
          Vid Love Tok
        </h1>
        <p className="leading-7">คลิปจาก TikTok ที่ทีมเลือกให้ Staff ดูและส่งให้คู่ได้</p>
      </header>
      <Suspense
        fallback={
          <p role="status" className="mt-4">
            กำลังโหลด…
          </p>
        }
      >
        <AllClips />
      </Suspense>
    </>
  );
}
