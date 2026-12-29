// What the page says while there is no partner to show.
import Image from "next/image";
import Link from "next/link";
import { Polaroid } from "@/components/polaroid";
import { scenePaper } from "@/components/scene";
import { arrow, mainButton, plainButton, quietButton } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import { initial } from "@/lib/staff/initial";

type Me = { alias: string; photo?: string | null };

function MyPhoto({
  me,
  ...polaroid
}: { me: Me } & Pick<
  React.ComponentProps<typeof Polaroid>,
  "size" | "className"
>) {
  return (
    <Polaroid
      tone="sun"
      letter={initial(me.alias)}
      picture={me.photo ?? undefined}
      caption={me.alias}
      {...polaroid}
    />
  );
}

/** As wide as the phone in the design, 390px, up to where the paper starts. */
function Collage({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden
      className={`relative left-1/2 -mt-7 w-[390px] shrink-0 -translate-x-1/2 ${className}`}
    >
      {children}
    </div>
  );
}

function Nobody({ className }: { className: string }) {
  return (
    <div
      className={`absolute grid place-items-center surface-outline bg-surface pt-1.5 font-head text-[72px] leading-[72px] ${className}`}
    >
      ?
    </div>
  );
}

function HrContact() {
  return (
    <>
      {hrContact ? (
        <a href={hrContact.href} className={quietButton}>
          ติดต่อ HR
        </a>
      ) : (
        <p className="py-3 leading-6 font-bold">ติดต่อ HR</p>
      )}
      <p className="text-center text-sm leading-[22px] text-ink-muted">
        {hrContact?.label ?? "กำลังรอช่องทางจาก HR"}
      </p>
    </>
  );
}

export function NoPartner({ me }: { me: Me }) {
  return (
    <>
      <Collage className="h-[319.3px]">
        <MyPhoto
          me={me}
          size="alone"
          className="absolute! top-[34.3px] -left-3.5 -rotate-7"
        />
        <Nobody className="top-20 left-[196px] h-[214px] w-44 rotate-6" />
      </Collage>
      <div className={`${scenePaper} pt-[24.4px] pb-[26px]`}>
        <h1 className="text-[34px] leading-[48px] font-bold max-[360px]:text-[28px]">
          ยังไม่มีคู่ของคุณ
        </h1>
        <p className="-mt-px">HR กำลังจับคู่ให้ เมื่อเรียบร้อยแล้วรูปคู่ของคุณจะมาแปะตรงนี้</p>
        <p className="mt-2">
          ระหว่างรอ เขียนสมุดเฟรนด์ชิพไว้ก่อนได้ ถ้าคิดว่าตกหล่น ทัก HR ได้เลย
        </p>
      </div>
      <div className="mt-auto flex flex-col items-center pt-8 pb-3">
        <Link href="/buddy/setup" className={`${mainButton} mb-2.5 w-full`}>
          เขียนสมุดเฟรนด์ชิพ
        </Link>
        <HrContact />
      </div>
    </>
  );
}

export function NotJoined({ me }: { me: Me }) {
  return (
    <>
      <Collage className="h-[285.3px]">
        <div className="absolute top-[18.4px] left-[143px] h-[233.3px] w-[314px] rotate-5 surface-paper-lilac" />
        <MyPhoto
          me={me}
          size="pair"
          className="absolute! top-[22.3px] left-2 -rotate-6"
        />
        <Polaroid
          size="waiting"
          tone="blush"
          letter={
            <Image src="/icons/clock.svg" alt="" width={62} height={62} />
          }
          caption="รอเข้าเว็บ"
          className="absolute! top-[38px] left-[196px] rotate-5"
        />
      </Collage>
      <div className={`${scenePaper} pt-[33px] pb-[31.8px]`}>
        <h1 className="text-[28px] leading-10 font-bold">คู่ของคุณยังไม่มา</h1>
        <p className="mt-[6.5px]">
          จับคู่เรียบร้อยแล้ว แต่คู่ยังไม่เคยเข้าเว็บ ฝากข้อความไว้ก่อนได้ เขาจะเห็นตอนเข้ามาครั้งแรก
        </p>
      </div>
      <div className="mt-auto pt-8 pb-2">
        <Link
          href="/buddy/messages/letters"
          className="-mx-3.5 flex min-h-[116px] items-center gap-3.5 pt-[19px] pr-[21px] pb-[21px] pl-[19px] surface-paper"
        >
          <span className="grid h-[72px] w-[78px] shrink-0 place-items-center">
            <Image
              src="/envelope.png"
              alt=""
              width={78}
              height={55}
              className="h-auto -rotate-6"
            />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-xl leading-[30px]">เขียนจดหมายทิ้งไว้</b>
            <span className="block text-[15px] leading-[23px]">
              เป็นซองแรกที่คู่จะได้เปิด
            </span>
          </span>
          {arrow}
        </Link>
      </div>
    </>
  );
}

/** Never says whose side it was, or why. */
export function PairOver({ me, chat }: { me: Me; chat: string }) {
  return (
    <>
      <Collage className="h-[299.7px]">
        <div className="absolute top-[18.4px] left-[-45.9px] h-[233.3px] w-[331.9px] -rotate-5 surface-paper-coral" />
        <MyPhoto
          me={me}
          size="pair"
          className="absolute! top-[30.3px] left-[22px] -rotate-6"
        />
        <Nobody className="top-[62px] left-[208px] h-[190px] w-[156px] rotate-5" />
      </Collage>
      <div className={`${scenePaper} pt-[28.5px] pb-[27.5px]`}>
        <h1 className="text-[28px] leading-10 font-bold">กำลังหาคู่ใหม่ให้คุณ</h1>
        <p className="mt-[6.5px]">คู่เดิมปิดไปแล้ว HR จะจับคู่ให้ใหม่ และแจ้งในหน้านี้</p>
        <p className="mt-2">แชทเดิมส่งเพิ่มไม่ได้แล้ว แต่ยังอ่านได้</p>
      </div>
      <div className="mt-auto flex flex-col items-center pt-8 pb-0.5">
        <Link
          href={`/buddy/messages?chat=${chat}`}
          className={`${plainButton} mb-1 w-full`}
        >
          อ่านแชทเก่า
        </Link>
        <HrContact />
      </div>
    </>
  );
}
