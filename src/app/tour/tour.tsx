"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { mainButton, quietButton, sticker } from "@/components/ui";
import { starters } from "@/lib/messages/starters";
import { noteSkipped } from "./first-visit";
import { type Box, placeAround } from "./place";
import {
  BuddyScreen,
  careScreen,
  ChatScreen,
  HomeScreen,
  MissionScreen,
} from "./screens";
import { type Step, steps } from "./steps";

const question = starters[1]!;
/** Clear of the button to leave the tour. */
const BELOW_SKIP = 76;
const shade = "#281420c2";

function boxOf(parts: Element[]): Box {
  const boxes = parts.map((part) => part.getBoundingClientRect());
  return {
    left: Math.min(...boxes.map(({ left }) => left)),
    top: Math.min(...boxes.map(({ top }) => top)),
    right: Math.max(...boxes.map(({ right }) => right)),
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  };
}

/**
 * Follows the target, which moves while its page comes in and when the window
 * changes. Nothing until it is known.
 */
function usePlaces(step: Step) {
  const card = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<ReturnType<typeof placeAround>>();
  useEffect(() => {
    const find = () => [...document.querySelectorAll(`[inert] ${step.target}`)];
    scrollTo({ top: 0, behavior: "instant" });
    const parts = find();
    if (step.scroll && parts.length) {
      const { top, bottom } = boxOf(parts);
      const by =
        step.scroll === "start"
          ? top - BELOW_SKIP
          : bottom - innerHeight * 0.84;
      if (by > 0) scrollTo({ top: by, behavior: "instant" });
    }
    let last = "";
    let frame = 0;
    const look = () => {
      frame = requestAnimationFrame(look);
      const parts = find();
      if (!parts.length) return;
      const now = placeAround(
        boxOf(parts),
        step,
        { width: document.documentElement.clientWidth, height: innerHeight },
        card.current?.offsetHeight ?? 0,
      );
      const key = JSON.stringify(now);
      if (key === last) return;
      last = key;
      setPlaces(now);
    };
    frame = requestAnimationFrame(look);
    return () => cancelAnimationFrame(frame);
  }, [step]);
  return { card, places };
}

function StepOver({
  step,
  number,
  onNext,
  onBack,
  onSkip,
}: {
  step: Step;
  number: number;
  onNext: () => void;
  onBack?: () => void;
  onSkip: () => void;
}) {
  const { card, places } = usePlaces(step);
  const light =
    "absolute rounded-[16px] border-3 border-dashed border-[#fffbef]";
  const lit = places && {
    ...places.light,
    boxShadow: `0 0 0 200vmax ${shade}`,
  };
  return (
    <>
      {!places && (
        <div className="absolute inset-0" style={{ background: shade }} />
      )}
      {lit &&
        (step.tap ? (
          <button
            type="button"
            aria-label={step.text}
            className={`${light} cursor-pointer outline-offset-3 outline-ci-sun focus-visible:outline-3 active:scale-100!`}
            style={lit}
            onClick={onNext}
          />
        ) : (
          <div className={light} style={lit} />
        ))}
      <div
        ref={card}
        className={`absolute inset-x-3.5 mx-auto max-w-[452px] px-[22px] py-5 surface-paper ${places ? "motion-safe:animate-dialog-in" : "invisible"}`}
        style={{ top: places?.card ?? 0 }}
      >
        <h2
          id="tour-title"
          className="text-[23px] leading-[34px] font-bold text-balance"
        >
          {step.title}
        </h2>
        <p id="tour-text" className="mt-0.5 leading-[26px] text-pretty">
          {step.text}
        </p>
        <div className="mt-3 flex min-h-11 items-center gap-2.5">
          <span className="mr-auto text-[15px] font-bold">
            <span className="sr-only">ขั้นที่ </span>
            {number}/{steps.length}
          </span>
          {onBack && (
            <button type="button" className={quietButton} onClick={onBack}>
              ย้อนกลับ
            </button>
          )}
          {!step.tap && (
            <button
              type="button"
              className={`${mainButton} min-h-[52px]!`}
              onClick={onNext}
            >
              ต่อไป
            </button>
          )}
        </div>
      </div>
      {places && step.tap && (
        <div aria-hidden className="pointer-events-none">
          <span
            className="absolute -m-[22px] size-11 poke-ring rounded-full border-4 border-ink"
            style={{ left: places.finger.x, top: places.finger.y }}
          />
          <span
            className="absolute drop-shadow-[0_4px_4px_#14080e73]"
            style={{
              left: places.hand.left,
              top: places.hand.top,
              width: places.hand.width,
              transformOrigin: places.hand.origin,
              scale: places.hand.mirrored ? "-1 1" : undefined,
            }}
          >
            <Image
              src={
                places.hand.points === "down"
                  ? "/ticket/hand-down.webp"
                  : "/ticket/hand.webp"
              }
              alt=""
              width={places.hand.points === "down" ? 520 : 112}
              height={places.hand.points === "down" ? 458 : 117}
              sizes="112px"
              loading="eager"
              className={`h-auto w-full max-w-none ${places.hand.points === "down" ? "poke-hand-down" : "poke-hand"}`}
            />
          </span>
        </div>
      )}
      <button
        type="button"
        className={`absolute min-h-11 rounded-full bg-[#fffbef] px-3.5 text-[15px] leading-[22px] font-bold ${places?.skip.atEnd ? "bottom-3.5" : "top-3.5"}`}
        style={{ right: places?.skip.right ?? 14 }}
        onClick={onSkip}
      >
        ข้าม
      </button>
    </>
  );
}

/** The card before the first step, and the one after the last. */
function Cover({
  picture,
  title,
  text,
  main,
  other,
}: {
  picture: React.ReactNode;
  title: string;
  text: string;
  main: { label: string; onClick: () => void };
  other: { label: string; onClick: () => void };
}) {
  return (
    <div
      className="absolute inset-0 overflow-y-auto"
      style={{ background: shade }}
    >
      <div className="relative mx-auto mt-[clamp(64px,18dvh,150px)] mb-6 w-[calc(100%-36px)] max-w-[420px] px-[26px] pt-32 pb-7 text-center surface-paper motion-safe:animate-dialog-in">
        {picture}
        <h2
          id="tour-title"
          className="text-[28px] leading-10 font-bold text-balance wrap-anywhere"
        >
          {title}
        </h2>
        <p id="tour-text" className="mt-2 leading-[27px]">
          {text}
        </p>
        <button
          type="button"
          className={`${mainButton} mt-4 w-full`}
          onClick={main.onClick}
        >
          {main.label}
        </button>
        <button
          type="button"
          className={`${quietButton} mt-2`}
          onClick={other.onClick}
        >
          {other.label}
        </button>
      </div>
    </div>
  );
}

/**
 * Teaches the web app like the start of a game: the visitor plays through copies
 * of its pages, which have examples in them and do nothing by themselves.
 */
export function Tour({
  name,
  photo,
  alias,
  isNew,
  pair,
}: {
  name: string;
  photo?: string;
  /** The one of the visitor, or an example. */
  alias: string;
  /** Has no alias yet, so choosing one comes next. */
  isNew: boolean;
  /** The card with the two of a pair, which the server makes. */
  pair: React.ReactNode;
}) {
  const router = useRouter();
  /** 0 is the welcome, and the one after the last step is the end. */
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const step = steps[at - 1];
  const screen = step?.screen ?? "home";

  // Next.js keeps a page that someone left. The next visit starts over.
  useLayoutEffect(() => () => setAt(0), []);

  // The button that was pressed is gone with the last step.
  useEffect(() => dialog.current?.focus({ preventScroll: true }), [at]);

  const skip = () => {
    noteSkipped();
    router.push("/");
  };
  return (
    <>
      <div inert>
        {screen === "home" && <HomeScreen name={name} photo={photo} />}
        {screen === "buddy" && <BuddyScreen alias={alias} pair={pair} />}
        {screen === "chat" && (
          <ChatScreen
            draft={step?.draft ? question : ""}
            sent={step?.sent && question}
          />
        )}
        {screen === "mission" && (
          <MissionScreen alias={alias} done={Boolean(step?.done)} />
        )}
        {screen === "care" && careScreen}
      </div>
      <div
        // A new one for each step, so that a screen reader reads it.
        key={at}
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        data-system={
          screen === "home" ? "main" : screen === "care" ? "care" : "buddy"
        }
        className="fixed inset-0 z-50 touch-pinch-zoom overflow-hidden outline-none"
        onKeyDown={({ key }) => {
          if (key === "Escape") skip();
        }}
      >
        {step ? (
          <StepOver
            step={step}
            number={at}
            onNext={() => setAt(at + 1)}
            onBack={at > 1 ? () => setAt(at - 1) : undefined}
            onSkip={skip}
          />
        ) : at === 0 ? (
          <Cover
            picture={
              <Image
                src="/logo.png"
                alt=""
                width={176}
                height={182}
                loading="eager"
                className={`${sticker} absolute -top-[52px] left-[calc(50%-88px)] w-44 -rotate-4`}
              />
            }
            title={`ยินดีต้อนรับ ${name}`.trim()}
            text="มาลองเล่นเว็บด้วยกันสักรอบ"
            main={{ label: "เริ่มเลย", onClick: () => setAt(1) }}
            other={{ label: "ไว้ทีหลัง", onClick: skip }}
          />
        ) : (
          <Cover
            picture={
              <Image
                src="/star.png"
                alt=""
                width={150}
                height={149}
                loading="eager"
                className={`${sticker} absolute -top-9 left-[calc(50%-75px)] w-[150px] -rotate-8`}
              />
            }
            title="เล่นเป็นแล้ว"
            text={isNew ? "เริ่มจากตั้งชื่อในวงการกันเลย" : "ดูวิธีใช้อีกรอบได้ที่รูปโปรไฟล์"}
            main={{
              label: isNew ? "ทำสมุดเฟรนด์ชิพ" : "ไปหน้าแรก",
              onClick: () =>
                router.push(isNew ? "/buddy/setup?next=%2Fbuddy" : "/"),
            }}
            other={{ label: "เล่นอีกรอบ", onClick: () => setAt(1) }}
          />
        )}
      </div>
    </>
  );
}
