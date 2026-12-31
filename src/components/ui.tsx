// What Buddy&Budder, Mental Health and the shared pages all use. The colors of the
// bar, the main button and the paper follow data-system (see globals.css).
import Image from "next/image";
import Link from "next/link";
import { useId } from "react";
import { Leaving } from "./leaving";
import { OfflineStrip } from "./offline-strip";
import { Opening } from "./opening";

export const mainButton =
  "surface-label-main flex min-h-[58px] items-center justify-center gap-2 px-6 leading-6 font-bold disabled:opacity-60";
export const plainButton =
  "surface-label-plain flex min-h-[58px] items-center justify-center gap-2 px-6 leading-6 font-bold disabled:opacity-60";

export const focusRing =
  "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-navy";
export const quietButton =
  "inline-flex min-h-12 items-center bg-[url(/textures/crayon-underline.png)] bg-size-[calc(100%-20px)_9px] bg-position-[center_bottom_4px] bg-no-repeat px-3 font-bold disabled:opacity-60";

/** The shadow of a cut-out picture. */
export const sticker = "h-auto drop-shadow-[0_2px_2px_#3a223047]";

type System = "main" | "buddy" | "care";

/** Makes `max-w-column` wide enough for two columns next to each other. */
export const wideColumn = "lg:[--column:960px]";

/** One column, a little wider on a tablet, with the bar of its system on top. */
export function Page({
  title,
  back,
  action,
  tabs,
  fixed = false,
  waiting = false,
  wide = false,
  children,
}: {
  title: React.ReactNode;
  back: {
    href: string;
    label: string;
    /** Can keep someone on the page, with preventDefault. */
    onClick?: React.MouseEventHandler;
  };
  /** A button at the end of the bar. */
  action?: React.ReactNode;
  /** A TabBar, for the systems that have one. */
  tabs?: React.ReactNode;
  /**
   * As high as the screen and without space around the content, for a page that
   * scrolls a part of itself, such as the chat.
   */
  fixed?: boolean;
  /**
   * Stands in for a page that is loading. For the first half second only the bar
   * and the menu are there, or it would flash before the real page.
   */
  waiting?: boolean;
  /** Has room for two columns on a tablet on its side, from `lg` on. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Leaving waiting={waiting}>
      <div className={wide ? wideColumn : undefined}>
        <div
          data-page
          className={`flex flex-col overflow-clip ${fixed ? "h-(--screen,100dvh)" : "min-h-dvh"}`}
        >
          <header className="relative z-20 h-[70px] shrink-0 bg-(image:--bar) bg-size-[100%_100%] px-2 pt-[7px] [view-transition-name:page-bar] short:h-[58px] short:pt-0.5">
            <div className="mx-auto flex max-w-column items-center gap-1">
              <Link
                href={back.href}
                aria-label={back.label}
                data-back
                onClick={back.onClick}
                // Larger than it looks, up to the corner of the screen.
                className="relative grid size-11 place-items-center rounded-control before:absolute before:-top-[7px] before:-right-1 before:-bottom-3 before:-left-2 active:bg-[#3a223014]"
              >
                <Image
                  src="/icons/caret-left.svg"
                  alt=""
                  width={22}
                  height={22}
                />
              </Link>
              <div className="min-w-0 flex-1 truncate text-[21px] leading-8 font-bold">
                {title}
              </div>
              {action}
            </div>
          </header>
          <OfflineStrip />
          <main
            data-fixed={fixed || undefined}
            className={`mx-auto flex w-full max-w-column flex-1 flex-col ${fixed ? "min-h-0 pt-2.5" : "px-6 pt-7 pb-6 tablet:flex-none"} ${waiting ? "animate-appear-late" : "motion-safe:animate-page-in"}`}
          >
            {children}
          </main>
          {tabs}
          <Opening />
        </div>
      </div>
    </Leaving>
  );
}

/** The paper behind the pages of a system. Everything inside takes its colors. */
export function Paper({
  system,
  children,
}: {
  system: System;
  children: React.ReactNode;
}) {
  return (
    <div data-system={system} className="min-h-dvh bg-ground texture-page">
      {children}
    </div>
  );
}

const overview = { href: "/", label: "กลับไปหน้า Overview" };

/** A page that belongs to neither system, such as the profile. */
export function MainPage({
  back = overview,
  ...page
}: Omit<React.ComponentProps<typeof Page>, "back"> & {
  back?: { href: string; label: string };
}) {
  return (
    <Leaving waiting={page.waiting}>
      <Paper system="main">
        <Page back={back} {...page} />
      </Paper>
    </Leaving>
  );
}

/** Like MainPage, in the colors of Buddy&Budder. */
export function BuddyPage({
  back = overview,
  ...page
}: Omit<React.ComponentProps<typeof Page>, "back"> & {
  back?: { href: string; label: string };
}) {
  return (
    <Leaving waiting={page.waiting}>
      <Paper system="buddy">
        <Page back={back} {...page} />
      </Paper>
    </Leaving>
  );
}

/** Marks a row or card as something to press. */
export const arrow = (
  <span className="grid size-10 shrink-0 place-items-center bg-[url(/textures/crayon-ring.png)] bg-contain">
    <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
  </span>
);

/** A page that only says one thing, with one main button at the bottom. */
export function Notice({
  title,
  picture,
  main,
  more,
  children,
}: {
  title: string;
  picture?: React.ReactNode;
  main: { href: string; label: string };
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
          className="shrink-0 motion-safe:animate-pop"
        />
      )}
      {children}
    </label>
  );
}

/** One of a few answers, each on its own strip of paper. */
export function Choice({
  note,
  children,
  className = "min-h-[67px] py-4",
  ...input
}: React.ComponentProps<"input"> & {
  checked: boolean;
  /** What choosing it does, under the name. */
  note?: string;
}) {
  return (
    <label
      className={`-mx-1.5 flex cursor-pointer gap-3 px-[22px] font-bold ${className} ${focusRing} ${note ? "min-h-[90px]! items-start" : "items-center"} ${
        input.checked
          ? "surface-paper-mist in-data-[system=buddy]:surface-paper-blush"
          : "surface-paper"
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
            className="max-w-none -rotate-6 motion-safe:animate-pop"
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
      <span className="min-w-0 leading-6 wrap-anywhere">
        {children}
        {note && (
          <span className="block text-sm leading-[22px] font-medium text-ink-muted">
            {note}
          </span>
        )}
      </span>
    </label>
  );
}

const tagTones = {
  plain: "surface-slip",
  danger: "surface-slip-danger text-danger",
  busy: "surface-slip-lilac",
  ok: "surface-slip-mist text-ok",
};

export function Tag({
  tone = "plain",
  children,
}: {
  tone?: keyof typeof tagTones;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex min-h-[42px] max-w-full shrink-0 items-center px-[17px] py-2 text-sm leading-[22px] font-bold wrap-anywhere ${tagTones[tone]}`}
    >
      {children}
    </span>
  );
}

/** A drop-down list with its label on top. */
export function Picker({
  label,
  value,
  options,
  className,
  onChange,
  disabled,
}: {
  label: string;
  className?: string;
  value: string;
  options: { value: string; name: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`relative flex flex-col gap-1 leading-6 font-bold ${className ?? ""}`}
    >
      {label}
      <select
        value={value}
        disabled={disabled}
        className="min-h-[54px] w-full appearance-none surface-outline bg-surface pr-10 pl-3.5 font-medium text-ellipsis outline-none"
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.name}
          </option>
        ))}
      </select>
      <Image
        src="/icons/caret-right.svg"
        alt=""
        width={18}
        height={18}
        className="pointer-events-none absolute right-4 bottom-[18px] rotate-90"
      />
    </label>
  );
}

export function ErrorText({ id, children }: React.ComponentProps<"p">) {
  return (
    <p
      id={id}
      className="flex items-start gap-1.5 self-start rounded-control bg-surface px-1.5 text-sm leading-[22px] text-danger"
    >
      <Image
        src="/icons/warning.svg"
        alt=""
        width={18}
        height={18}
        className="mt-0.5"
      />
      {children}
    </p>
  );
}

/** A text box with its label on top. */
export function Field({
  label,
  error,
  hint,
  ...input
}: {
  label: string;
  error?: string;
  hint?: string;
} & React.ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={id} className="leading-6 font-bold">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className="min-h-[54px] w-full surface-outline bg-surface px-3.5 outline-none placeholder:text-ink-muted disabled:text-ink-muted"
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm leading-[22px] text-ink-muted">
          {hint}
        </p>
      )}
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </div>
  );
}
