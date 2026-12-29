import type { Metadata } from "next";
import { Arriving } from "@/components/arriving";
import { Loading } from "@/components/state-screen";
import { getMySupportRequest } from "@/lib/support/data";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../ui";
import { Support } from "./support";
import { Hotline } from "./ui";

export const metadata: Metadata = { title: "ขอคุยกับ HR | Vid Luv Vid U" };

async function MySupport() {
  await requireStaff("/care/support");
  const request = await getMySupportRequest();
  if (request === "signed-out") {
    return (
      <Notice title="เข้าสู่ระบบก่อน" picture={<Hotline className="self-end" />}>
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่อขอคุยกับ HR ถ้าเร่งด่วนโทร 1323 ได้เลย ไม่ต้องเข้าสู่ระบบ
      </Notice>
    );
  }
  if (request === "not-ready") {
    return (
      <Notice title="ยังไม่เปิดรับคำขอ" picture={<Hotline className="self-end" />}>
        ตอนนี้ยังไม่มี HR ที่รับเรื่องครบ 2 คน เราเลยยังไม่เปิดให้ส่ง
        เพื่อไม่ให้คำขอของคุณค้างโดยไม่มีใครเห็น ถ้าอยากคุยตอนนี้โทร 1323 ได้ตลอด 24 ชั่วโมง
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
      <Arriving
        fallback={
          // The hotline must not wait for anything to load.
          <div className="flex items-start justify-between">
            <div>
              <Loading />
            </div>
            <Hotline />
          </div>
        }
      >
        <MySupport />
      </Arriving>
    </CarePage>
  );
}
