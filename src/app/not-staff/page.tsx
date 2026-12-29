import type { Metadata } from "next";
import { io } from "next/cache";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Scene, scenePaper } from "@/components/scene";
import { OtherAccountButton } from "@/components/sign-in";
import { Bar } from "@/components/state-screen";
import { quietButton } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import { loginPage } from "@/lib/staff/next-page";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "ไม่พบอีเมลนี้ในรายชื่อ Staff | Vid Luv Vid U",
};

async function Email() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) redirect(loginPage("/"));
  // HR may have added the person since they signed in.
  const { data: onList, error } = await supabase.rpc("claim_staff");
  if (error) throw new Error(`claim_staff failed: ${error.code}`);
  if (onList) redirect("/");
  return session.claims.email;
}

const photo = (
  <>
    <div className="absolute top-[-58.9px] left-[143px] h-[267.8px] w-[314px] rotate-8 surface-paper-lilac" />
    <div className="absolute top-[34px] left-[150px] h-[260.7px] w-[188px] idle-sway rotate-6">
      <Image
        src="/photo-clip.png"
        alt=""
        width={188}
        height={261}
        loading="eager"
        className="h-[260.85px] w-[188px] max-w-none drop-shadow-[0_2.35px_2.35px_#3a223047]"
      />
      <div className="absolute top-[30.1px] left-[16.3px] h-[205.5px] w-[155.4px] bg-ci-blush pt-[72.9px] text-center text-[56px] leading-[84px] font-bold">
        ?
      </div>
    </div>
  </>
);

export default function NotStaffPage() {
  return (
    <Scene
      picture={photo}
      pictureClassName="h-[291.8px]"
      actions={
        <>
          <OtherAccountButton main />
          <div className="flex flex-col items-center pt-2.5 pb-9">
            {hrContact ? (
              <>
                <a href={hrContact.href} className={quietButton}>
                  ติดต่อ HR
                </a>
                <p className="text-sm leading-[22px] text-ink-muted">
                  {hrContact.label}
                </p>
              </>
            ) : (
              <p className="text-sm leading-[22px] text-ink-muted">
                กำลังรอช่องทางติดต่อจาก HR
              </p>
            )}
          </div>
        </>
      }
    >
      <div className={`${scenePaper} min-h-[276.5px] pt-[25.3px] pb-4`}>
        <h1 className="text-[31px] leading-[45px] font-bold max-[360px]:text-[28px]">
          ไม่พบอีเมลนี้
          <br />
          ในรายชื่อ <span className="font-head font-normal">Staff</span>
        </h1>
        <p className="-mx-2.5 mt-[10.9px] min-h-[54px] bg-[url(/textures/strip-graph.png)] bg-size-[100%_100%] px-5 pt-[13px] pb-[11px] text-[17px] leading-[30px] font-semibold wrap-anywhere drop-shadow-[0_2px_2px_#3a223047]">
          <Suspense fallback={<Bar className="h-6 w-44" />}>
            <Email />
          </Suspense>
        </p>
        <p className="mt-[12.8px]">
          ลองใช้อีเมลที่ให้ไว้ตอนสมัคร Staff ถ้ายังเข้าไม่ได้ ทัก HR ให้ช่วยตรวจรายชื่อ
        </p>
      </div>
    </Scene>
  );
}
