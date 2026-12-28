import type { Metadata } from "next";
import { Scene, scenePaper } from "@/components/scene";
import { Cassette } from "@/components/state-screen";
import { requireStaff } from "@/lib/staff/current";
import { Suspense } from "react";
import { TellOtherTab } from "./tell-other-tab";

export const metadata: Metadata = { title: "เข้าสู่ระบบแล้ว | Vid Luv Vid U" };

async function Tell() {
  await requireStaff("/signed-in");
  return <TellOtherTab />;
}

/** The end of signing in from a form whose session had ended. */
export default function SignedInPage() {
  return (
    <Scene
      picture={
        <>
          <div className="absolute top-[50px] left-[150px] h-[220px] w-[300px] rotate-6 surface-paper-teal" />
          <Cassette className="absolute! top-[90px] left-[50px] w-[270px] -rotate-4" />
        </>
      }
      pictureClassName="h-[310px]"
      actions={null}
    >
      <div className={`${scenePaper} py-7`}>
        <h1 className="text-[28px] leading-10 font-bold">เข้าสู่ระบบแล้ว</h1>
        <p className="mt-1">
          กลับไปแท็บเดิมแล้วกดส่งอีกครั้ง ข้อความที่เขียนไว้ยังอยู่ที่นั่น ปิดแท็บนี้ได้เลย
        </p>
      </div>
      <Suspense>
        <Tell />
      </Suspense>
    </Scene>
  );
}
