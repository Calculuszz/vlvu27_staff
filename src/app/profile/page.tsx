import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Arriving } from "@/components/arriving";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowScreen } from "@/components/state-screen";
import { MainPage, plainButton } from "@/components/ui";
import { getMyPhoto } from "@/lib/buddy-profile/data";
import { getDeletionDuty } from "@/lib/deletion/data";
import { hrContact } from "@/lib/hr-contact";
import { initial } from "@/lib/staff/initial";
import { requireStaff } from "@/lib/staff/current";
import { getMe } from "@/lib/staff/me";
import { getSupportDuty } from "@/lib/support/desk";
import { SignOutForm } from "./sign-out-form";
import { SignedOut } from "./signed-out";

export const metadata: Metadata = { title: "โปรไฟล์ของฉัน | Vid Luv Vid U" };

function Row({
  href,
  icon,
  title,
  prefetch,
  children,
}: {
  /** Without an address there is nothing to open yet. */
  href?: string;
  icon: string;
  title: string;
  prefetch?: false;
  children: React.ReactNode;
}) {
  const row =
    "flex min-h-[71px] items-center gap-3.5 border-b-2 border-[#a9c1cc] py-1.5";
  const content = (
    <>
      <Image src={`/icons/${icon}.svg`} alt="" width={26} height={26} />
      <span className="min-w-0 flex-1 leading-[28.5px]">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm leading-[28.5px] text-ink-muted">
          {children}
        </span>
      </span>
      {href && (
        <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
      )}
    </>
  );
  return (
    <li className="last:*:border-b-0">
      {!href ? (
        <div className={row}>{content}</div>
      ) : href.startsWith("/") ? (
        <Link href={href} prefetch={prefetch} className={row}>
          {content}
        </Link>
      ) : (
        <a href={href} className={row}>
          {content}
        </a>
      )}
    </li>
  );
}

async function Profile() {
  await requireStaff("/profile");
  const me = await getMe();
  if (!me) return <SignedOut />;
  const [support, deletion, photo] = await Promise.all([
    getSupportDuty(),
    getDeletionDuty(),
    getMyPhoto(),
  ]);
  const name = me.info?.nickname ?? "";
  const department = me.info?.department;
  const [user, host] = me.email?.split("@") ?? [];

  const admin = [];
  if (me.info?.roles.includes("admin"))
    admin.push({ href: "/admin", title: "หน้าผู้ดูแล" });
  if (support)
    admin.push({ href: "/care/admin/support", title: "คำขอคุยกับ HR" });
  if (deletion)
    admin.push({ href: "/admin/deletion", title: "ลบข้อมูลตามกำหนด" });

  return (
    <>
      <section className="relative -mt-7 min-h-[269px] pt-[73px] pb-4 pl-[198px] max-[380px]:pl-[190px]">
        <div className="absolute top-[45px] -right-[52px] left-[-56px] h-[202px] -rotate-2 surface-paper-blush min-[480px]:inset-x-[calc(var(--column)/2-24px-50vw)]" />
        <Polaroid
          size="large"
          letter={initial(name)}
          picture={photo}
          caption={name}
          className="absolute! top-[26px] left-0 -rotate-5"
        />
        <div className="relative -mr-3.5">
          <h1 className="line-clamp-2 text-[34px] leading-[48px] font-bold break-words max-[380px]:text-[28px]">
            {name || "Staff"}
          </h1>
          <p className="leading-7">
            {department ? `Staff ฝ่าย ${department}` : "ยังไม่มีชื่อฝ่าย"}
          </p>
          {me.email && (
            <p className="mt-[23px] -mr-6 -ml-4 bg-[url(/textures/strip-graph.png)] bg-size-[100%_100%] py-3 pr-3 pl-7 leading-7 font-semibold break-words max-[400px]:text-sm max-[380px]:pl-4 max-[380px]:text-[13px]">
              {/* A student email is too long for one line. */}
              {user}
              <wbr />@{host}
            </p>
          )}
        </div>
      </section>

      <ul className="relative -mx-3.5 px-[23px] py-[7px] surface-paper">
        <Row icon="pencil" title="ชื่อในวงการ" href="/buddy/setup">
          คู่ของคุณเห็นหน้านี้
        </Row>
        <Row icon="eye" title="คำใบ้ของฉัน" href="/buddy/setup/hints">
          ใบ้ตัวเองให้คู่เดา สัปดาห์ละข้อ
        </Row>
        <Row icon="note-pencil" title="ของที่ชอบกิน" href="/profile/foods">
          ใส่ได้ 5 อย่าง คู่ของคุณจะเห็น
        </Row>
        <Row icon="shield-check" title="ข้อมูลของฉัน" href="/profile/data">
          ใครเห็นอะไร และเก็บไว้นานเท่าไร
        </Row>
        <Row icon="info" title="ดูวิธีใช้อีกรอบ" href="/tour" prefetch={false}>
          ลองเล่นเว็บทีละขั้น
        </Row>
        <Row icon="phone" title="ติดต่อ HR" href={hrContact?.href}>
          {hrContact?.label ?? "กำลังรอช่องทางจาก HR"}
        </Row>
        {admin.map(({ href, title }) => (
          <Row key={href} icon="key" title={title} href={href}>
            เห็นเฉพาะคนที่มีสิทธิ์
          </Row>
        ))}
      </ul>

      <SignOutForm account={me.account} className="mt-auto pt-10 pb-4">
        <button
          type="submit"
          className={`${plainButton} min-h-[58px]! w-full gap-2`}
        >
          <Image src="/icons/sign-out.svg" alt="" width={24} height={24} />
          ออกจากระบบ
        </button>
      </SignOutForm>
    </>
  );
}

export default function ProfilePage() {
  return (
    <MainPage title="โปรไฟล์ของฉัน">
      <Arriving
        fallback={
          <>
            <div className="flex gap-7">
              <Polaroid
                size="large"
                letter=""
                className="-rotate-5 animate-appear-late"
              />
              <div className="flex-1 pt-14">
                <Bar className="h-8 w-28" />
                <Bar className="mt-4 h-5 w-32" />
              </div>
            </div>
            <Bar className="mt-14 h-72 w-full" />
            <SlowScreen />
          </>
        }
      >
        <Profile />
      </Arriving>
    </MainPage>
  );
}
