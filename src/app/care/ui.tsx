import Image from "next/image";
import Link from "next/link";
import { mainButton } from "./admin/surveys/ui";

export const focusRing =
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy";
export const quietButton =
  "inline-flex min-h-12 items-center bg-[url(/textures/crayon-underline.png)] bg-size-[calc(100%-20px)_9px] bg-position-[center_bottom_4px] bg-no-repeat px-3 font-bold disabled:opacity-60";

/** The shadow of a cut-out picture. */
export const sticker = "h-auto drop-shadow-[0_2px_2px_#3a223047]";

/** A phone-width page with the bar of the Mental Health system on top. */
export function CarePage({
  title,
  back = { href: "/care", label: "กลับไปหน้า Mental Health" },
  children,
}: {
  title: React.ReactNode;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col overflow-clip">
      <header className="h-[70px] bg-[url(/textures/bar-care.png)] bg-size-[100%_100%] px-2 pt-1">
        <div className="mx-auto flex max-w-[480px] items-center gap-1">
          <Link
            href={back.href}
            aria-label={back.label}
            className="grid size-11 place-items-center rounded-control"
          >
            <Image src="/icons/caret-left.svg" alt="" width={22} height={22} />
          </Link>
          <p className="text-[21px] leading-8 font-bold">{title}</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-7 pb-6">
        {children}
      </main>
    </div>
  );
}

/** Marks a row or card as something to press. */
export const arrow = (
  <span className="grid size-10 shrink-0 place-items-center bg-[url(/textures/crayon-ring.png)] bg-contain">
    <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
  </span>
);

export function Notice({
  title,
  picture,
  main = { href: "/care", label: "กลับไปหน้าแรก" },
  more,
  children,
}: {
  title: string;
  picture?: React.ReactNode;
  main?: { href: string; label: string };
  /** Something else to do, under the main button. */
  more?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col gap-8">
      {picture}
      <div className="-mx-3 px-7 py-8 surface-paper">
        <h1 className="text-[28px] leading-10 font-bold">{title}</h1>
        <p className="mt-1">{children}</p>
      </div>
      <div className="mt-auto flex flex-col items-center gap-1">
        <Link href={main.href} className={`${mainButton} w-full`}>
          {main.label}
        </Link>
        {more}
      </div>
    </div>
  );
}

export function Chip({
  children,
  ...input
}: React.ComponentProps<"input"> & { checked: boolean }) {
  return (
    <label
      className={`flex min-h-[52px] min-w-[52px] cursor-pointer items-center justify-center gap-1.5 rounded-card px-[18px] py-[13px] leading-6 ${focusRing} ${
        input.checked
          ? "font-bold surface-label-sun"
          : "font-semibold surface-label-plain"
      }`}
    >
      <input {...input} className="sr-only" />
      {input.checked && (
        <Image
          src="/textures/crayon-check.png"
          alt=""
          width={20}
          height={18}
          className="shrink-0"
        />
      )}
      {children}
    </label>
  );
}

/** One of a few answers, each on its own strip of paper. */
export function Choice({
  children,
  ...input
}: React.ComponentProps<"input"> & { checked: boolean }) {
  return (
    <label
      className={`-mx-1.5 flex min-h-[67px] cursor-pointer items-center gap-3 px-[22px] py-4 font-bold ${focusRing} ${
        input.checked ? "surface-paper-mist" : "surface-paper"
      }`}
    >
      <input {...input} type="radio" className="sr-only" />
      <span className="grid size-[30px] shrink-0 place-items-center">
        {input.checked ? (
          <Image
            src="/heart.png"
            alt=""
            width={38}
            height={36}
            className="max-w-none -rotate-6"
          />
        ) : (
          <Image
            src="/textures/crayon-ring.png"
            alt=""
            width={26}
            height={26}
          />
        )}
      </span>
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </label>
  );
}
