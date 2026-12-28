import Image from "next/image";
import Link from "next/link";
import { OfflineStrip } from "@/components/offline-strip";
import { Scene, sceneObject, scenePaper } from "@/components/scene";
import { OtherAccountButton } from "@/components/sign-in";
import { mainButton } from "@/components/ui";
import { getMe } from "@/lib/staff/me";

/** Every admin page: the logo, the name of the system and its menu on the left. */
export function AdminShell({
  title,
  nav,
  children,
}: {
  title: React.ReactNode;
  nav: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="group mx-auto max-w-[1280px] lg:flex">
      <aside className="px-5 pt-4 group-has-data-no-access:hidden lg:w-[268px] lg:shrink-0 lg:pt-[22px]">
        <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-[11px]">
          <Image
            src="/logo.png"
            alt="Vid Luv Vid U"
            width={113}
            height={116}
            priority
            className="h-auto w-16 lg:w-[107px]"
          />
          <p className="text-[21px] leading-8 lg:px-2">{title}</p>
        </div>
        {nav}
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-16 lg:pt-7 lg:pr-9 lg:pl-2">
        <OfflineStrip />
        {children}
      </main>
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
  children = "ถ้าควรเข้าได้ ให้ผู้ดูแลระบบเพิ่มสิทธิ์ให้",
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
