import type { Metadata } from "next";
import { io } from "next/cache";
import { headers } from "next/headers";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Scene, sceneObject, scenePaper } from "@/components/scene";
import { GoogleButton } from "@/components/sign-in";
import { Cassette } from "@/components/state-screen";
import { externalLink, inAppBrowser } from "@/lib/staff/in-app";
import { loginPage, nextPage } from "@/lib/staff/next-page";
import { createClient } from "@/lib/supabase/server";
import { ForgetMessages } from "./forget-messages";
import { InAppGuide } from "./in-app-guide";

export const metadata: Metadata = { title: "เข้าสู่ระบบ | Vid Luv Vid U" };

const problems = {
  cancelled: (
    <>
      หน้าต่างของ Google ถูกปิดก่อนเสร็จ{" "}
      <span className="inline-block">ลองอีกครั้งได้เลย</span>
    </>
  ),
  google: "ต่อกับ Google ไม่สำเร็จ ลองอีกครั้ง ถ้ายังไม่ได้ให้ลองเบราว์เซอร์อื่น",
};

const collage = (
  <>
    <div className="absolute top-[33px] left-[186.9px] h-[241.9px] w-[278.3px] rotate-8 surface-paper-teal" />
    <div className="absolute top-[231px] left-[-68.6px] h-[190.1px] w-[287.2px] -rotate-8 surface-paper-sun" />
    <Image
      src="/envelope.png"
      alt=""
      width={226}
      height={160}
      loading="eager"
      className={`idle-float ${sceneObject} top-[84px] left-[176px] h-40 w-[226px] rotate-9`}
    />
    <Cassette className="absolute! top-[262px] left-[128px] w-[228px] rotate-5" />
    <Image
      src="/logo.png"
      alt=""
      width={230}
      height={237}
      loading="eager"
      className={`idle-sway ${sceneObject} top-[92px] left-3 h-[236.7px] w-[230px] -rotate-5`}
    />
  </>
);

const front = (
  <>
    <div className="absolute inset-x-[-16.5px] -top-[28.9px] h-[115.8px] surface-paper min-[480px]:inset-x-[calc(240px-50vw-16px)] tablet:hidden" />
    <div className="absolute top-[7px] left-1/2 h-[54px] w-[390px] -translate-x-1/2 tablet:-top-12">
      <Image
        src="/logo-kws.png"
        alt="กวศ."
        width={30}
        height={44}
        className="absolute top-[5px] left-[133.7px] h-11 w-[30.2px]"
      />
      <Image
        src="/logo-smo.png"
        alt="สโมสรนิสิตวิทยาศาสตร์ จุฬาฯ"
        width={60}
        height={54}
        className="absolute left-[195.9px] h-[54px] w-[60.4px]"
      />
    </div>
    <h1 className="absolute top-[398px] left-1/2 flex h-[186px] w-[min(390px,100vw)] -translate-x-1/2 items-end">
      <Image
        src="/wordmark.png"
        alt="Vid Luv Vid U 2027"
        width={390}
        height={186}
        priority
        className="h-auto w-full"
      />
    </h1>
  </>
);

function Welcome({
  next,
  problem,
}: {
  next: string;
  problem?: React.ReactNode;
}) {
  return (
    <Scene
      picture={collage}
      pictureClassName="h-[539.2px]"
      front={front}
      actions={
        <>
          <GoogleButton next={next} className="w-full" />
          <p className="pt-[8.2px] pb-[25.8px] text-sm leading-[22px] text-ink-muted">
            ใช้อีเมลที่ให้ไว้ตอนสมัคร Staff
          </p>
        </>
      }
    >
      {problem ? (
        <div
          className={`${scenePaper} px-[21.7px]! pt-[48.1px] pb-[26px]`}
          role="alert"
        >
          <div className="flex min-h-[101px] gap-3 surface-outline bg-danger-soft px-[13px] pt-[13px] pb-3 [border-image-source:url(/textures/outline-error.png)]!">
            <Image
              src="/icons/warning.svg"
              alt=""
              width={24}
              height={24}
              className="shrink-0 self-start"
            />
            <div>
              <p className="leading-6 font-bold text-danger">ยังเข้าสู่ระบบไม่ได้</p>
              <p className="mt-0.5 text-[15px] leading-[23px]">{problem}</p>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`${scenePaper} min-h-[167.6px] pt-[49.4px] pb-6 text-center`}
        >
          <p className="text-[21px] leading-8 font-bold max-[380px]:text-[19px]">
            ความรักที่บริสุทธิ์ มันสวยงามเสมอ
          </p>
          <p className="mt-0.5">
            รวมกิจกรรม บัดดี้ และพื้นที่พักใจ
            <br />
            ของ Staff ไว้ในที่เดียว
          </p>
        </div>
      )}
    </Scene>
  );
}

async function Login({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { next: address, error } = await searchParams;
  const next = nextPage(address);

  const requested = await headers();
  const userAgent = requested.get("user-agent") ?? "";
  if (inAppBrowser(userAgent)) {
    const page = loginPage(next);
    return (
      <InAppGuide
        page={page}
        link={externalLink(userAgent, requested.get("host") ?? "", page)}
      />
    );
  }

  // Supabase compares the session's expiry with the clock.
  await io();
  const { data: session } = await (await createClient()).auth.getClaims();
  if (session) redirect(next);

  const problem = Object.entries(problems).find(([name]) => name === error);
  return (
    <>
      <ForgetMessages />
      <Welcome next={next} problem={problem?.[1]} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<Welcome next="/" />}>
      <Login searchParams={searchParams} />
    </Suspense>
  );
}
