import Image from "next/image";
import { mainButton } from "./ui";

const object = "absolute max-w-none drop-shadow-[0_5px_4px_#3a223059]";

/** The pictures of a cassette with both reels, 760 by 487. */
export function Cassette({
  className = "",
  empty = false,
}: {
  className?: string;
  /** Only the reel of the person looking, for before they have a buddy. */
  empty?: boolean;
}) {
  const reel = "absolute top-[36.8%] h-auto w-[11.55%]";
  return (
    <span
      className={`block aspect-[760/487] drop-shadow-[0_5px_4px_#3a223059] ${className}`}
    >
      <Image
        src="/cassette.png"
        alt=""
        fill
        sizes="300px"
        loading="eager"
        className="object-contain"
      />
      <Image
        src="/reel-me.png"
        alt=""
        width={34}
        height={34}
        className={`idle-turn ${reel} left-[23.6%]`}
      />
      {!empty && (
        <Image
          src="/reel-mate.png"
          alt=""
          width={34}
          height={34}
          className={`idle-turn ${reel} left-[64.9%]`}
        />
      )}
    </span>
  );
}

const art = {
  lost: (
    <>
      <div className="absolute top-[89px] left-[143px] h-[270px] w-[320px] rotate-6 surface-paper-teal" />
      <Image
        src="/bicycle.png"
        alt=""
        width={264}
        height={192}
        loading="eager"
        className={`idle-sway ${object} top-[134px] left-[69px] h-auto w-[264px] -rotate-8`}
      />
      <Image
        src="/arrow.png"
        alt=""
        width={84}
        height={70}
        className={`${object} top-[317px] left-[260px] h-auto w-[84px] rotate-40`}
      />
    </>
  ),
  broken: (
    <>
      <div className="absolute top-[56px] left-[-47px] h-[238px] w-[344px] -rotate-4 surface-paper-coral" />
      <Image
        src="/tape.svg"
        alt=""
        width={363}
        height={160}
        className="absolute top-[260px] left-[50px] max-w-none"
      />
      <Cassette className="absolute! top-[66px] left-[46px] w-[290px] -rotate-4" />
    </>
  ),
  offline: (
    <>
      <div className="absolute top-[71px] left-[143px] h-[255px] w-[316px] rotate-6 surface-paper-lilac" />
      <div
        className={`idle-sway ${object} top-[128px] left-[14px] w-[350px] -rotate-3`}
      >
        <Image
          src="/pager.png"
          alt=""
          width={350}
          height={250}
          loading="eager"
          className="h-auto w-full"
        />
        <p className="absolute top-[92px] left-[52px] flex items-center gap-2 text-2xl leading-9 font-bold">
          <Image src="/icons/wifi-slash.svg" alt="" width={30} height={30} />
          ไม่มีสัญญาณ
        </p>
      </div>
    </>
  ),
  slow: (
    <>
      <div className="absolute top-[63px] left-[165px] h-[236px] w-[290px] rotate-8 surface-paper-teal" />
      <div className="absolute top-[283px] left-[-40px] h-[203px] w-[284px] -rotate-6 surface-paper-sun" />
      <Image
        src="/logo.png"
        alt=""
        width={222}
        height={228}
        className={`idle-sway ${object} top-[62px] left-[84px] h-auto w-[222px] -rotate-4`}
      />
      <Cassette className="absolute! top-[318px] left-[94px] w-[222px] rotate-3" />
    </>
  ),
};

/** Where the white paper starts. */
const heights = {
  lost: "h-[413px]",
  broken: "h-[422px]",
  offline: "h-[429px]",
  slow: "h-[493px]",
};

/**
 * A whole page for when something is wrong: a picture, what happened on white
 * paper and one main button at the bottom.
 */
export function StateScreen({
  picture,
  title,
  children,
  actions,
}: {
  picture: keyof typeof art;
  title: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}) {
  const long = picture === "broken" || picture === "slow";
  return (
    <div
      data-system="main"
      className="min-h-dvh overflow-x-clip bg-ground texture-page tablet:flex tablet:flex-col tablet:justify-center"
    >
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6 pb-11 tablet:min-h-0">
        {picture === "lost" && (
          <p
            aria-hidden
            className="absolute top-[66.6px] ml-0.5 font-head text-[62px] leading-[70px] font-bold"
          >
            404
          </p>
        )}
        <div
          className={`relative -z-0 -ml-6 w-[390px] shrink-0 ${heights[picture]}`}
        >
          {art[picture]}
        </div>
        <div
          className={`relative -mx-3.5 px-[27px] ${long ? "pt-[31px] pb-[29px]" : "pt-[34px] pb-[33px]"} surface-paper`}
        >
          <h1
            className={`leading-[43px] font-bold ${long ? "text-[28px]" : "text-[30px]"}`}
          >
            {title}
          </h1>
          <p className="mt-1.5">{children}</p>
        </div>
        <div className="mt-auto flex flex-col pt-10">{actions}</div>
      </main>
    </div>
  );
}

export function RetryLabel() {
  return (
    <>
      <Image src="/icons/retry.svg" alt="" width={24} height={24} />
      ลองใหม่
    </>
  );
}

/** For pages where people look for help, and that failed. */
export function HelpLine() {
  return (
    <a
      href="tel:1323"
      className="mt-3 flex min-h-11 items-center justify-center gap-2 underline"
    >
      <Image src="/icons/phone.svg" alt="" width={20} height={20} />
      สายด่วนสุขภาพจิต 1323 โทรได้ตลอด 24 ชั่วโมง
    </a>
  );
}

const slowText = "ยังโหลดอยู่ อินเทอร์เน็ตตรงนี้อาจช้า รออีกนิดหรือลองใหม่ได้";

// Loads the same address again. A link, because React does not run anything in
// a fallback that is still waiting for the server.
const reload = (
  <a href="" className={`${mainButton} w-full`}>
    <RetryLabel />
  </a>
);

/** Goes in a Suspense fallback of a whole page, and shows after ten seconds. */
export function SlowScreen() {
  return (
    <div className="fixed inset-0 z-30 animate-appear-slow overflow-y-auto">
      <StateScreen picture="slow" title="นานกว่าปกติ" actions={reload}>
        {slowText}
      </StateScreen>
    </div>
  );
}

/** Like SlowScreen, for a page where the rest can be used in the meantime. */
export function SlowNotice() {
  return (
    <div className="animate-appear-slow">
      <div className="my-3 px-6 py-5 surface-paper">
        <p className="text-xl leading-[30px] font-bold">นานกว่าปกติ</p>
        <p className="mb-3">{slowText}</p>
        {reload}
      </div>
    </div>
  );
}

/** A Suspense fallback in words. Shows nothing for the first half second. */
export function Loading() {
  return (
    <>
      <p role="status" className="animate-appear-late">
        กำลังโหลด…
      </p>
      <SlowNotice />
    </>
  );
}

/** A gray bar in the place of a text that is still loading. */
export function Bar({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`block animate-appear-late rounded-[3px] bg-[#3a223021] ${className}`}
    />
  );
}
