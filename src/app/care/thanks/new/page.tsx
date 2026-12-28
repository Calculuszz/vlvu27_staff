import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { getThanksForm } from "@/lib/thanks/data";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../../ui";
import { ThanksForm } from "./form";

export const metadata: Metadata = { title: "เขียนขอบคุณ | Vid Luv Vid U" };

async function Write() {
  await requireStaff("/care/thanks/new");
  const form = await getThanksForm();
  if (!form) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อเขียนขอบคุณใครสักคน
      </Notice>
    );
  }
  if (form.people.length === 0) {
    return (
      <Notice title="ยังเขียนไม่ได้">
        ยังไม่มีรายชื่อ Staff ในระบบ พอรายชื่อเข้ามาแล้วจะเลือกคนรับได้ที่หน้านี้
      </Notice>
    );
  }
  return <ThanksForm {...form} />;
}

export default function WriteThanksPage() {
  return (
    <CarePage
      title="เขียนขอบคุณ"
      back={{ href: "/care/thanks", label: "กลับไปหน้าขอบคุณกัน" }}
    >
      <Suspense fallback={<Loading />}>
        <Write />
      </Suspense>
    </CarePage>
  );
}
