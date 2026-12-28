import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { listSentThanks } from "@/lib/thanks/data";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../../ui";
import { SentThanks } from "./list";

export const metadata: Metadata = {
  title: "ข้อความที่คุณส่ง | Vid Luv Vid U",
};

async function Sent() {
  await requireStaff("/care/thanks/sent");
  const sent = await listSentThanks();
  if (!sent) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อดูข้อความที่คุณส่ง</Notice>
    );
  }
  return <SentThanks {...sent} />;
}

export default function SentThanksPage() {
  return (
    <CarePage
      title="ข้อความที่คุณส่ง"
      back={{ href: "/care/thanks", label: "กลับไปหน้าขอบคุณกัน" }}
    >
      <Suspense fallback={<Loading />}>
        <Sent />
      </Suspense>
    </CarePage>
  );
}
