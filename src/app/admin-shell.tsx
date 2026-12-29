import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { OfflineStrip } from "@/components/offline-strip";
import { Scene, sceneObject, scenePaper } from "@/components/scene";
import { OtherAccountButton } from "@/components/sign-in";
import { mainButton, Paper } from "@/components/ui";
import { getMe } from "@/lib/staff/me";
import { getWaiting } from "@/lib/staff/waiting";
import { AdminMenu, AdminTabs } from "./admin-nav";

async function navProps() {
  const { reports, questions, feedback, requests, support, deletion } =
    await getWaiting();
  return {
    counts: {
      "/buddy/admin/reports": reports,
      "/care/admin/data-questions": questions,
      "/care/admin/feedback": feedback,
      "/care/admin/support": requests,
      "/admin/deletion": deletion?.todo ?? 0,
    },
    duties: [
      ...(support ? (["support"] as const) : []),
      ...(deletion ? (["deletion"] as const) : []),
    ],
  };
}

const Tabs = async () => <AdminTabs {...await navProps()} />;

/** Every admin page: the menu on the left, and the tabs of its section on top. */
export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <Paper system="main">
      <div className="group min-h-dvh lg:flex">
        <aside className="border-line bg-[#fffdf8] px-4 py-2.5 group-has-data-no-access:hidden max-lg:border-b-2 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r-2 lg:py-5">
          <AdminMenu counts={navProps().then(({ counts }) => counts)} />
        </aside>
        <main className="min-w-0 flex-1 px-4 pt-4 pb-16 lg:px-10 lg:pt-6">
          <div className="max-w-[1080px]">
            <OfflineStrip />
            <Suspense fallback={<AdminTabs />}>
              <Tabs />
            </Suspense>
            {children}
          </div>
        </main>
      </div>
    </Paper>
  );
}

/** The template of the admin pages: a new page rises a little under the tabs. */
export function PageFade({ children }: { children: React.ReactNode }) {
  return (
    <div className="[--page-rise:18px] [--page-shift:0px] motion-safe:animate-page-in">
      {children}
    </div>
  );
}

const lockedPhoto = (
  <>
    <div className="absolute top-[89.7px] left-[124.1px] h-[250.6px] w-[331.9px] rotate-6 surface-paper-sun" />
    <div className="absolute top-[110px] left-[58px] h-[260.4px] w-[214px] -rotate-5">
      <Image
        src="/polaroid.png"
        alt=""
        width={214}
        height={260}
        loading="eager"
        className={`${sceneObject} h-[260.4px] w-[214px]`}
      />
      <div className="absolute top-[7.2px] left-[7.2px] grid h-[197.6px] w-[198px] place-items-center bg-ci-lilac">
        <Image src="/icons/lock.svg" alt="" width={84} height={84} />
      </div>
      <p className="absolute inset-x-0 top-[205.4px] text-center font-hand text-sm leading-[22px]">
        เฉพาะผู้ดูแล
      </p>
    </div>
  </>
);

/** Fills the screen in place of an admin page, for someone without the role. */
export async function NoAccess({
  title = "หน้านี้สำหรับผู้ดูแล",
  children = "ถ้าควรเข้าได้ ให้ผู้ดูแลเพิ่มสิทธิ์ให้",
}: {
  title?: string;
  children?: React.ReactNode;
}) {
  const me = await getMe();
  return (
    <div data-no-access className="fixed inset-0 z-20 overflow-y-auto">
      <Scene
        as="div"
        picture={lockedPhoto}
        pictureClassName="h-[401.3px]"
        actions={
          <>
            <Link href="/" className={`${mainButton} w-full`}>
              กลับไปหน้า Overview
            </Link>
            <div className="pt-1 pb-[30px]">
              <OtherAccountButton />
            </div>
          </>
        }
      >
        <div className={`${scenePaper} min-h-[169.3px] pt-[33.6px] pb-8`}>
          <h1 className="text-[28px] leading-10 font-bold">{title}</h1>
          <p className="mt-[5.9px]">
            บัญชี <b className="wrap-anywhere">{me?.email}</b> ยังไม่มีสิทธิ์ {children}
          </p>
        </div>
      </Scene>
    </div>
  );
}
