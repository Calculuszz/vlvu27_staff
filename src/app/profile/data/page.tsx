import type { Metadata } from "next";
import Link from "next/link";
import { Arriving } from "@/components/arriving";
import { Bar, SlowNotice } from "@/components/state-screen";
import { MainPage } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import { requireStaff } from "@/lib/staff/current";
import { getMe } from "@/lib/staff/me";
import { SignedOut } from "../signed-out";

export const metadata: Metadata = { title: "ข้อมูลของฉัน | Vid Luv Vid U" };

const latin = "font-head font-normal";

/** Who sees what, and for how long. HR has to approve this text (README). */
const kinds = [
  {
    name: (
      <>
        <span className={latin}>Mood Check</span> และความเห็นนิรนาม
      </>
    ),
    seen: "ทีม HR และผู้ดูแลเว็บเห็นคำตอบ แต่ไม่เห็นว่าใครตอบ",
    kept: "ภายใน 30 วันหลังจบโครงการ",
    paper: "surface-paper-mist",
  },
  {
    name: (
      <>
        คำขอคุยกับ <span className={latin}>HR</span>
      </>
    ),
    seen: "HR 2 คนที่รับเรื่องเท่านั้น",
    kept: "30 วันหลังปิดเรื่อง",
    paper: "surface-paper-cream",
  },
  {
    name: "ข้อความกับคู่",
    seen: "คุณกับคู่ และ Admin เมื่อมีการรายงาน",
    kept: "กำลังรอระยะเวลาจาก HR",
    paper: "surface-paper-blush",
  },
  {
    name: "สมุดเฟรนด์ชิพ",
    seen: "คุณกับคู่ของคุณ",
    kept: "กำลังรอระยะเวลาจาก HR",
    paper: "surface-paper-coral",
  },
];

const paper = "-mx-2.5 px-[25px]";

async function MyData() {
  await requireStaff("/profile/data");
  const me = await getMe();
  if (!me) return <SignedOut />;
  const { info } = me;
  const fields = [
    ["รหัสนิสิต", info?.student_id],
    ["อีเมล", info?.email ?? me.email],
    ["ชื่อ-นามสกุล", info?.full_name],
    ["ชื่อเล่น", info?.nickname],
    ["ฝ่าย", info?.department],
    ["คณะ", info?.faculty],
    ["ภาควิชา", info?.major],
    ["ชั้นปี", info?.year],
  ];

  return (
    <section
      aria-labelledby="from-hr"
      className={`${paper} pt-[27px] pb-6 surface-paper`}
    >
      <h2 id="from-hr" className="text-[21px] leading-8 font-bold">
        ข้อมูลที่ <span className={latin}>HR</span> นำเข้า
      </h2>
      {info ? (
        <dl className="mt-1">
          {fields.map(([name, value]) => (
            <div key={name} className="flex gap-3">
              <dt className="w-[104px] shrink-0 font-bold">{name}</dt>
              <dd className="min-w-0 flex-1 break-words">{value ?? "ยังไม่มี"}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>ยังไม่พบชื่อของคุณในรายชื่อ Staff</p>
      )}
      <p className="mt-2 text-sm leading-[22px]">
        <Link href="/profile/foods" className="underline">
          ของที่ชอบกิน
        </Link>{" "}
        แก้เองได้ ข้อมูลอื่นถ้ามีอะไรไม่ถูก แจ้ง HR ให้แก้ให้
        {hrContact && (
          <>
            {" "}
            <a href={hrContact.href} className="underline">
              {hrContact.label}
            </a>
          </>
        )}
      </p>
    </section>
  );
}

export default function MyDataPage() {
  return (
    <MainPage
      title={<h1>ข้อมูลของฉัน</h1>}
      back={{ href: "/profile", label: "กลับไปหน้าโปรไฟล์" }}
    >
      <p className={`${paper} -mt-[19px] pt-[27px] pb-[26px] surface-paper`}>
        เว็บนี้เก็บเท่าที่ต้องใช้ในโครงการ และแยกเรื่องความรู้สึกออกจากบัญชีของคุณ
      </p>
      {kinds.map(({ name, seen, kept, paper: color }) => (
        <section
          key={seen}
          className={`${paper} -mt-[3px] pt-[27px] pb-[26px] ${color}`}
        >
          <h2 className="text-[21px] leading-8 font-bold">{name}</h2>
          <p>
            <b>เห็นได้:</b> {seen}
          </p>
          <p>
            <b>ลบเมื่อ:</b> {kept}
          </p>
        </section>
      ))}
      <Arriving
        fallback={
          <div className={`${paper} py-7 surface-paper`}>
            <Bar className="h-6 w-40" />
            <Bar className="mt-3 h-40 w-full" />
            <SlowNotice />
          </div>
        }
      >
        <MyData />
      </Arriving>
      <p
        className={`${paper} -mt-1 py-[27px] text-[15px] leading-6 surface-paper`}
      >
        ข้อความหน้านี้ให้ HR ตรวจก่อนเปิดใช้จริง
      </p>
    </MainPage>
  );
}
