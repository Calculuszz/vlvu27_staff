import type { Metadata } from "next";
import { Suspense } from "react";
import { getMySupportRequest } from "@/lib/support/data";
import { CarePage, Notice } from "../ui";
import { Support } from "./support";
import { Hotline } from "./ui";

export const metadata: Metadata = { title: "ขอคุยกับ HR | Vid Luv Vid U" };

async function MySupport() {
  const request = await getMySupportRequest();
  if (request === "signed-out") {
    return (
      <Notice title="เข้าสู่ระบบก่อน" picture={<Hotline className="self-end" />}>
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อขอคุยกับ HR ถ้าเร่งด่วนโทร 1323 ได้เลย ไม่ต้องเข้าสู่ระบบ
      </Notice>
    );
  }
  return <Support request={request} />;
}

export default function SupportPage() {
  return (
    <CarePage
      title={
        <>
          ขอคุยกับ <span className="font-head font-normal">HR</span>
        </>
      }
    >
      <Suspense
        fallback={
          // The hotline must not wait for anything to load.
          <div className="flex items-start justify-between">
            <p role="status">กำลังโหลด…</p>
            <Hotline />
          </div>
        }
      >
        <MySupport />
      </Suspense>
    </CarePage>
  );
}
