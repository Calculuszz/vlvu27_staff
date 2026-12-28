import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { mainButton, quietButton, sticker } from "@/components/ui";
import { listMyThanks } from "@/lib/thanks/data";
import { requireStaff } from "@/lib/staff/current";
import { CarePage, Notice } from "../ui";
import { ThanksList } from "./list";

export const metadata: Metadata = { title: "ขอบคุณกัน | Vid Luv Vid U" };

const write = { href: "/care/thanks/new", label: "เขียนขอบคุณใครสักคน" };

const sent = (
  <Link href="/care/thanks/sent" className={quietButton}>
    ข้อความที่คุณส่ง
  </Link>
);

async function MyThanks() {
  await requireStaff("/care/thanks");
  const messages = await listMyThanks();
  if (!messages) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่ออ่านคำขอบคุณ หรือส่งให้เพื่อน
      </Notice>
    );
  }
  if (messages.length === 0) {
    return (
      <Notice
        title="ยังไม่มีข้อความถึงคุณ"
        main={write}
        more={sent}
        picture={
          <div className="relative -mt-2 h-[290px]">
            <div className="absolute top-4 -right-14 left-[100px] h-[230px] rotate-6 surface-paper-blush" />
            <Image
              src="/flower.png"
              alt=""
              width={173}
              height={220}
              loading="eager"
              className={`${sticker} absolute top-0 left-6 w-[212px] rotate-4`}
            />
            <Image
              src="/heart-small.png"
              alt=""
              width={84}
              height={78}
              className={`${sticker} absolute top-[146px] right-4 rotate-3`}
            />
          </div>
        }
      >
        ลองเริ่มขอบคุณใครสักคนก่อน เรื่องเล็ก ๆ ก็ได้
      </Notice>
    );
  }
  return (
    <>
      <div className="relative -mt-2 pr-20">
        <h1 className="text-[28px] leading-[42px] font-bold">มีคนอยากขอบคุณคุณ</h1>
        <p>{messages.length} ข้อความ</p>
        <Image
          src="/flower.png"
          alt=""
          width={76}
          height={97}
          loading="eager"
          className={`${sticker} absolute -top-1 -right-2.5 rotate-10`}
        />
      </div>
      <ThanksList messages={messages} />
      <div className="mt-auto flex flex-col items-center gap-1 pt-8">
        <Link href={write.href} className={`${mainButton} w-full`}>
          {write.label}
        </Link>
        {sent}
      </div>
    </>
  );
}

export default function ThanksPage() {
  return (
    <CarePage title="ขอบคุณกัน">
      <Suspense fallback={<Loading />}>
        <MyThanks />
      </Suspense>
    </CarePage>
  );
}
