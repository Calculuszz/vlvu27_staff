import Image from "next/image";
import Link from "next/link";
import { useId } from "react";

// People delete this data at /admin/deletion and nothing makes them do it in
// time, so these say what is planned and who does it.
const byHand = "หัวหน้า HR อนุมัติแล้วผู้ดูแลระบบเป็นคนลบ ระบบไม่ลบเอง";

/**
 * What each form tells people before they send. HR approves this text. Every
 * line has to match what the database keeps and who can open it, so change both
 * together.
 */
const notices = {
  moodCheck: {
    purpose: "ดูว่าช่วงนี้ทีมเป็นอย่างไร จะได้ดูแล Staff ได้ตรงจุด",
    data: "ข้อที่เลือก เก็บกับฝ่ายของคุณ (รอบแรกไม่เก็บฝ่าย) ส่วนข้อความที่พิมพ์เก็บแยก ไม่ผูกกับฝ่ายหรือข้ออื่น ทั้งหมดไม่มีชื่อหรือเวลาส่ง รายชื่อว่าใครตอบแล้วเก็บแยกไว้ เพื่อให้ตอบได้รอบละครั้ง",
    readers:
      "ทีม HR และผู้ดูแลเว็บเห็นผลรวม ผลแยกตามฝ่าย และข้อความที่พิมพ์ แต่ไม่เห็นว่าใครตอบ ถ้าฝ่ายคุณตอบกันน้อย คนที่เห็นอาจเดาได้ว่าเป็นคำตอบของใคร",
    kept: `ตั้งใจลบรายชื่อว่าใครตอบแล้วเมื่อปิดรอบ และลบคำตอบภายใน 30 วันหลังจบโครงการ เหลือแค่ผลสรุปที่ไม่มีข้อความที่พิมพ์ ${byHand}`,
  },
  feedback: {
    purpose: "ให้ HR อ่านและนำไปพิจารณาปรับปรุง",
    data: "ข้อความ เรื่องที่เลือก และหัวข้อถ้าใส่ โดยไม่เก็บชื่อ อีเมล หรือเวลาส่งไว้กับข้อความ",
    readers: "ทีม HR และผู้ดูแลเว็บ ถ้าเล่าเรื่องที่บอกได้ว่าเป็นใคร คนอ่านอาจเดาได้",
    kept: `ตั้งใจลบทั้งหมดภายใน 30 วันหลังจบโครงการ ${byHand}`,
  },
  support: {
    purpose: "ให้ HR ติดต่อกลับและดูแลเรื่องที่คุณขอ",
    data: "บัญชีของคุณ เรื่องที่อยากคุย ช่องทางติดต่อ รายละเอียด และเวลาส่ง เก็บแยกจาก Mood Check และความเห็นนิรนาม",
    readers:
      "HR 2 คนที่รับเรื่องเท่านั้นที่เปิดดูคำขอในเว็บนี้ได้ และระบบบันทึกทุกครั้งที่เปิดดูช่องทางติดต่อ",
    kept: `ตั้งใจลบ 30 วันหลังปิดเรื่อง และไม่เกิน 30 วันหลังจบโครงการ ${byHand} ถ้าคุณยกเลิกคำขอก่อนปิดเรื่อง ระบบลบให้ทันที`,
  },
  question: {
    purpose: "ให้แอดมินตอบคำถามเรื่องข้อมูลของคุณ",
    data: "บัญชีของคุณ คำถาม คำตอบ และวันที่ เก็บบัญชีไว้เพื่อให้คำตอบกลับมาหาคุณ เก็บแยกจาก Mood Check ความเห็นนิรนาม และคำขอคุยกับ HR และไม่เก็บว่าคุณมาจากหน้าไหน",
    readers:
      "แอดมินทุกคนเห็นคำถามกับวันที่ถาม แต่หน้าแอดมินไม่แสดงชื่อ ถ้าพิมพ์เรื่องที่บอกได้ว่าเป็นใคร แอดมินจะรู้",
    kept: `ตั้งใจลบทั้งหมดภายใน 30 วันหลังจบโครงการ ${byHand}`,
  },
};

/** Goes above the button that sends, on every form of the Mental Health system. */
export function PrivacyNotice({
  form,
  className = "",
  children,
}: {
  form: keyof typeof notices;
  className?: string;
  /** Anything else to know before sending. */
  children?: React.ReactNode;
}) {
  const { purpose, data, readers, kept } = notices[form];
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`py-[26px] surface-paper-mist ${className}`}
    >
      <h2 id={titleId} className="flex items-center gap-2 font-bold">
        <Image src="/icons/shield-check.svg" alt="" width={22} height={22} />
        ก่อนส่ง
      </h2>
      <dl className="mt-1 flex flex-col gap-1.5 text-[15px] leading-6">
        {[
          ["ใช้ทำอะไร", purpose],
          ["เก็บอะไร", data],
          ["ใครเห็น", readers],
          ["เก็บถึงเมื่อไร", kept],
        ].map(([term, text]) => (
          <div key={term}>
            <dt className="inline font-bold">{term}: </dt>
            <dd className="inline">{text}</dd>
          </div>
        ))}
        {form !== "question" && (
          <div>
            <dt className="inline font-bold">ถามเรื่องข้อมูล: </dt>
            <dd className="inline">
              {/* A new tab keeps what is typed in the form. Nothing may tell the
                  next page which form this was: not the address, not the
                  referrer, and no request before someone presses it. */}
              <Link
                href="/care/data-questions"
                target="_blank"
                rel="noopener noreferrer"
                prefetch={false}
                className="-my-2.5 inline-block py-2.5 font-bold text-navy underline underline-offset-4"
              >
                ติดต่อแอดมิน
                <span className="sr-only"> (เปิดแท็บใหม่)</span>
              </Link>
            </dd>
          </div>
        )}
      </dl>
      {children}
    </section>
  );
}
