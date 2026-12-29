import Image from "next/image";
import Link from "next/link";
import { mainButton } from "@/components/ui";
import { getPublishedChanges } from "@/lib/changes/data";
import { Notice } from "../ui";
import { ChangePair } from "./pair";

export async function Changes() {
  const changes = await getPublishedChanges();
  if (!changes) {
    return (
      <Notice title="เข้าสู่ระบบก่อน">
        เข้าสู่ระบบแล้วกลับมาที่หน้านี้เพื่ออ่านว่า HR ปรับปรุงอะไรไปแล้ว
      </Notice>
    );
  }
  if (changes.length === 0) {
    return (
      <Notice
        title="กล่องเพิ่งเปิด"
        main={{ href: "/care/feedback", label: "บอกเรื่องแรก" }}
        picture={
          <div className="relative h-[251px]">
            <div className="absolute -top-2 left-[106px] h-[252px] w-[340px] rotate-3 surface-paper-teal" />
            <Image
              src="/mailbox.png"
              alt=""
              width={420}
              height={407}
              loading="eager"
              className="absolute -top-3 left-[26px] h-auto w-[250px] idle-sway -rotate-4 drop-shadow-[0_5px_4px_#3a223059]"
            />
          </div>
        }
      >
        เมื่อ HR ปรับปรุงเรื่องไหนแล้ว จะมาเล่าที่นี่ว่าฟังอะไร และเปลี่ยนอะไร
      </Notice>
    );
  }
  return (
    <>
      <h1 className="text-[34px] leading-[48px] font-bold">
        คุณบอก เราฟัง
        <br />
        แล้วลงมือทำ
      </h1>
      <ul className="mt-5 flex flex-col gap-[42px]">
        {changes.map(({ id, heard, done }, index) => (
          <li key={id}>
            <ChangePair
              heard={heard}
              done={done}
              sun={index % 2 === 1}
              sticker={index === 0}
            />
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-12">
        <p className="text-sm leading-[22px] text-ink-muted">
          HR ตรวจแล้วว่าไม่มีข้อมูลที่บอกตัวคนได้
        </p>
        <Link href="/care/feedback" className={`${mainButton} mt-7 w-full`}>
          บอกเรื่องต่อไป
        </Link>
      </div>
    </>
  );
}
