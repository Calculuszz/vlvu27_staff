// What the page says while there is no partner to show.
import Image from "next/image";
import Link from "next/link";
import { PixelArt, question } from "@/components/pixel-art";
import { scenePaper } from "@/components/scene";
import { Bar, SlowNotice } from "@/components/state-screen";
import { PairTicket } from "@/components/ticket";
import { mainButton, plainButton, quietButton, sticker } from "@/components/ui";
import { hrContact } from "@/lib/hr-contact";
import { initial } from "@/lib/staff/initial";
import { MenuRow } from "../menu-row";

type Me = { alias: string; photo?: string | null };

/**
 * The ticket of the visitor next to the place for the one of a partner. As wide as
 * the phone in the design, 390px, up to where the paper starts.
 */
function Tickets({
  me,
  who = "คู่ของคุณ",
  state,
  children,
}: {
  me: Me;
  who?: string;
  /** Why there is no partner yet. */
  state: string;
  /** What is in the place of the partner. */
  children: React.ReactNode;
}) {
  return (
    <div
      aria-hidden
      className="relative left-1/2 -mt-7 h-[320px] w-[390px] shrink-0 -translate-x-1/2 max-[380px]:-mb-6 max-[380px]:scale-90 max-[350px]:-mb-10 max-[350px]:scale-[0.82]"
    >
      <PairTicket
        missing
        who={who}
        name={state}
        className="top-8 left-[194px] rotate-[3.5deg]"
      >
        <span className="idle-float">{children}</span>
      </PairTicket>
      <PairTicket
        who="คุณ"
        name={me.alias}
        className="top-[26px] left-2.5 -rotate-4"
      >
        {initial(me.alias)}
        {me.photo && (
          <Image
            src={`data:image/jpeg;base64,${me.photo}`}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        )}
      </PairTicket>
    </div>
  );
}

const nobody = (
  <PixelArt {...question} side={15} className="stroke-[#fffbef] stroke-[1.5]" />
);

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

/** While it is not known yet which of these it will be. */
export const LoadingWaiting = () => (
  <>
    <Tickets me={{ alias: "" }} state="">
      {null}
    </Tickets>
    <div className={`${scenePaper} min-h-[150px] pt-[33px] pb-[26px]`}>
      <Bar className="h-8 w-56 max-w-full" />
      <Bar className="mt-4 h-5 w-full" />
    </div>
    <SlowNotice />
  </>
);

export function NoPartner({ me }: { me: Me }) {
  return (
    <>
      <div className="relative">
        <Tickets me={me} state="HR กำลังจับคู่">
          {nobody}
        </Tickets>
        <Image
          src="/heart.png"
          alt=""
          width={66}
          height={62}
          loading="eager"
          className={`absolute top-[98px] left-[calc(50%-33px)] idle-beat -rotate-8 ${sticker}`}
        />
      </div>
      <div className={`${scenePaper} pt-[24.4px] pb-[26px]`}>
        <h1 className="text-[34px] leading-[48px] font-bold max-[360px]:text-[28px]">
          ยังไม่มีคู่ของคุณ
        </h1>
        <p className="mt-1">แวะเขียนสมุดเฟรนด์ชิพรอได้เลย</p>
        <p>(ถ้ารอนานแล้ว ทัก HR ได้นะ)</p>
      </div>
      <div className="mt-auto flex flex-col items-center pt-8 pb-3">
        <Link
          href="/buddy/setup?next=%2Fbuddy%2Fpartner"
          className={`${mainButton} mb-2.5 w-full`}
        >
          เขียนสมุดเฟรนด์ชิพ
        </Link>
        <HrContact />
      </div>
    </>
  );
}

export function NotJoined({ me, chat }: { me: Me; chat: string }) {
  return (
    <>
      <Tickets me={me} state="ยังไม่เคยเข้าเว็บ">
        <Image src="/icons/clock.svg" alt="" width={78} height={78} />
      </Tickets>
      <div className={`${scenePaper} pt-[33px] pb-[31.8px]`}>
        <h1 className="text-[28px] leading-10 font-bold">คู่ของคุณยังไม่มา</h1>
        <p className="mt-[6.5px]">
          จับคู่เรียบร้อยแล้ว แต่คู่ยังไม่เคยเข้าเว็บ ฝากข้อความไว้ก่อนได้ เขาจะเห็นตอนเข้ามาครั้งแรก
        </p>
      </div>
      <div className="mt-auto pt-8 pb-2">
        <div className="-mx-3.5">
          <MenuRow
            href={`/buddy/messages/letters/new?chat=${chat}`}
            picture="envelope"
            title="เขียนจดหมายทิ้งไว้"
          >
            เป็นซองแรกที่คู่จะได้เปิด
          </MenuRow>
        </div>
      </div>
    </>
  );
}

/** Never says whose side it was, or why. */
export function PairOver({ me, chat }: { me: Me; chat: string }) {
  return (
    <>
      <Tickets me={me} who="คู่ใหม่ของคุณ" state="HR กำลังหาให้">
        {nobody}
      </Tickets>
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
