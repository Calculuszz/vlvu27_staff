import Image from "next/image";

/** For pages where people look for help: nothing here is for emergencies. */
export function Hotline({ className = "" }: { className?: string }) {
  return (
    <a
      href="tel:1323"
      className={`-m-2.5 block shrink-0 px-[33px] py-[27px] surface-paper-sun max-[360px]:px-5 ${className}`}
    >
      <span className="block text-[15px] leading-[22px]">สายด่วนสุขภาพจิต</span>
      <span className="mt-1 flex items-center gap-2 font-head text-[34px] leading-10 font-bold">
        <Image src="/icons/phone.svg" alt="" width={24} height={24} />
        1323
      </span>
    </a>
  );
}
