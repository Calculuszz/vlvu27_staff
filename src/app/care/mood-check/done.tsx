import Image from "next/image";
import Link from "next/link";
import { mainButton, plainButton } from "../admin/surveys/ui";
import { quietButton } from "../ui";

const ring = (
  <span className="grid size-10 shrink-0 place-items-center bg-[url(/textures/crayon-ring.png)] bg-contain">
    <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
  </span>
);

/** Stays reachable whatever someone answered: this web app is not for emergencies. */
function HotlineCard() {
  return (
    <a
      href="tel:1323"
      className="flex items-center gap-7 px-8 py-6 surface-paper-sun"
    >
      <Image src="/icons/phone.svg" alt="" width={46} height={46} />
      <span className="flex-1">
        <span className="block text-xl leading-[30px] font-bold">
          โทร <span className="font-head font-normal">1323</span>
        </span>
        <span className="block text-[15px] leading-[23px]">
          สายด่วนสุขภาพจิต โทรได้ตลอด 24 ชั่วโมง
        </span>
      </span>
      {ring}
    </a>
  );
}

/** Asks for contact on another page, which knows nothing about the answers. */
function SupportCard() {
  return (
    <Link
      href="/care/support"
      className="flex items-center gap-4 py-4 pr-8 pl-5 surface-paper-lilac"
    >
      <Image
        src="/headphones.png"
        alt=""
        width={78}
        height={77}
        className="h-auto w-[78px] -rotate-6"
      />
      <span className="flex-1">
        <span className="block text-xl leading-[30px] font-bold">
          ให้ <span className="font-head font-normal">HR</span> ติดต่อกลับ
        </span>
        <span className="block text-[15px] leading-[23px]">
          ภายใน 2 วันทำการ
        </span>
      </span>
      {ring}
    </Link>
  );
}

/** Shown right after sending. The battery comes from this visit only. */
export function Done({
  battery = "battery-5",
  nextOpens,
  onClose,
  headingRef,
}: {
  battery?: string;
  nextOpens: string | null;
  /** Closes the pop-up. Without it, the button links to the first page. */
  onClose?: () => void;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const low = battery === "battery-1";
  const buttonClass = `${low ? plainButton : mainButton} w-full`;
  const label = low ? "ไม่เป็นไร กลับหน้าแรก" : "กลับไปหน้าแรก";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="relative -mx-6 flex h-56 items-center justify-center gap-6 px-6">
        <div className="absolute inset-y-4 right-4 -left-10 -rotate-2 surface-paper-mist" />
        <Image
          src={`/batteries/${battery}.png`}
          alt=""
          width={106}
          height={223}
          className="relative h-[223px] w-auto -rotate-8 drop-shadow-[0_5px_4px_#3a223059]"
        />
      </div>
      <div>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[28px] leading-[42px] font-bold outline-none"
        >
          ส่งแล้ว
          <br />
          {low ? "วันนี้หนักหน่อยนะ" : "ขอบคุณที่เช็กอิน"}
        </h1>
        <p className="mt-1">
          {low
            ? "คำตอบไม่ผูกกับชื่อของคุณ ถ้าอยากให้มีคนอยู่ข้าง ๆ เลือกทางไหนก็ได้"
            : `คำตอบไม่ผูกกับชื่อของคุณ ${nextRound(nextOpens)}`}
        </p>
      </div>
      {low && (
        <div className="-mx-2.5 flex flex-col">
          <HotlineCard />
          <SupportCard />
        </div>
      )}
      <div className="mt-auto flex flex-col items-center gap-1">
        {onClose ? (
          <button type="button" className={buttonClass} onClick={onClose}>
            {label}
          </button>
        ) : (
          <Link href="/" className={buttonClass}>
            {label}
          </Link>
        )}
        {!low && (
          <Link href="/care/support" className={quietButton}>
            อยากคุยกับ HR
          </Link>
        )}
      </div>
    </div>
  );
}

export function nextRound(nextOpens: string | null) {
  return nextOpens ? `รอบหน้าเปิด ${nextOpens}` : "เราเปิดรอบใหม่ทุก 2 สัปดาห์";
}
