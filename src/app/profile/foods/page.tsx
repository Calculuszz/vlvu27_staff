import type { Metadata } from "next";
import { Arriving } from "@/components/arriving";
import { Bar, SlowNotice } from "@/components/state-screen";
import { MainPage } from "@/components/ui";
import { requireStaff } from "@/lib/staff/current";
import { getMe } from "@/lib/staff/me";
import { SignedOut } from "../signed-out";
import { FoodsForm } from "./form";

export const metadata: Metadata = { title: "ของที่ชอบกิน | Vid Luv Vid U" };

async function Foods() {
  await requireStaff("/profile/foods");
  const me = await getMe();
  if (!me) return <SignedOut />;
  return <FoodsForm saved={me.info?.favorite_foods?.split(/, */) ?? []} />;
}

export default function FoodsPage() {
  return (
    <MainPage
      title={<h1>ของที่ชอบกิน</h1>}
      back={{ href: "/profile", label: "กลับไปหน้าโปรไฟล์" }}
    >
      <p className="-mx-2.5 -mt-[19px] px-[25px] pt-[27px] pb-[31px] surface-paper">
        ใส่ได้ไม่เกิน 5 อย่าง{" "}
        <span className="inline-block">คู่ของคุณจะเห็นรายการนี้</span>{" "}
        <span className="inline-block">เผื่ออยากซื้ออะไรมาฝาก</span>
      </p>
      <Arriving
        fallback={
          <>
            <Bar className="mt-6 h-[82px] w-full" />
            <Bar className="mt-8 h-8 w-40" />
            <Bar className="mt-2 h-24 w-full" />
            <SlowNotice />
          </>
        }
      >
        <Foods />
      </Arriving>
    </MainPage>
  );
}
