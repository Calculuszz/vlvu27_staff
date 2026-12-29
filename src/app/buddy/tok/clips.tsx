"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { mainButton, quietButton } from "@/components/ui";
import type { Clip } from "@/lib/clips/schema";
import type { Chat } from "@/lib/messages/schema";
import { reportGone } from "./actions";
import { Player } from "./player";
import { SendSheet } from "./send-sheet";

/** How far a finger has to move sideways to turn the page. */
const SWIPE = 50;

type Failure = { clip: string; why: "gone" | "stuck"; told?: boolean };

/** One clip at a time. After the last one comes the first again. */
export function Clips({
  clips,
  start = 0,
  chats,
  chat,
}: {
  clips: Clip[];
  /** Which clip to begin with. */
  start?: number;
  /** Where a clip can be sent. Without one, there is no button for it. */
  chats: Chat[];
  /** The chat someone came from. */
  chat?: string;
}) {
  const router = useRouter();
  /** The ID and not the place, because the list can change while this is kept. */
  const [current, setCurrent] = useState(clips[start]?.id);
  /** Goes up to load the same clip again. */
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<Failure>();
  const [sending, setSending] = useState(false);
  const finger = useRef<{ x: number; y: number }>(undefined);
  const count = useRef<HTMLParagraphElement>(null);
  // Next.js keeps a page that someone left, and this would still be open.
  useLayoutEffect(() => () => setSending(false), []);

  // Hidden since, perhaps. Then it begins again with the first one.
  const index = Math.max(
    clips.findIndex(({ id }) => id === current),
    0,
  );
  const clip = clips[index]!;
  const failure = failed?.clip === clip.id ? failed : undefined;
  const several = clips.length > 1;

  function open(next: number) {
    setCurrent(clips[(next + clips.length) % clips.length]!.id);
    setFailed(undefined);
  }

  function again() {
    setAttempt(attempt + 1);
    setFailed(undefined);
    count.current?.focus({ preventScroll: true });
  }

  function next() {
    open(index + 1);
    // The button may be gone, and this says which clip it is now.
    count.current?.focus({ preventScroll: true });
  }

  async function fail(why: Failure["why"]) {
    setFailed({ clip: clip.id, why });
    if (why !== "gone") return;
    const told = await reportGone(clip.id).catch(() => false);
    // Unless someone has moved on by now.
    if (told) {
      setFailed((now) => (now?.clip === clip.id ? { ...now, told } : now));
    }
  }

  return (
    <div
      className="-mx-6 -mt-7 flex flex-1 touch-pan-y flex-col px-6"
      onTouchStart={({ touches }) => {
        const touch = touches[0];
        finger.current = touch && { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={({ changedTouches }) => {
        const touch = changedTouches[0];
        const from = finger.current;
        finger.current = undefined;
        if (!from || !touch || !several || sending) return;
        const x = touch.clientX - from.x;
        const y = touch.clientY - from.y;
        if (Math.abs(x) < SWIPE || Math.abs(x) < 2 * Math.abs(y)) return;
        open(index + (x < 0 ? 1 : -1));
      }}
    >
      {/* Measured from the bar, on a screen of 390px. */}
      <div
        className={`relative -mx-6 shrink-0 ${failure ? "h-[478.8px]" : "h-[556.2px]"}`}
      >
        <div className="relative mx-auto h-full max-w-[390px]">
          <div
            className={`absolute left-[238.8px] w-[242.5px] rotate-6 surface-paper-teal ${failure ? "top-[48.6px] h-[362.9px]" : "top-[52.6px] h-[414.7px]"}`}
          />
          <div
            className={`absolute left-[14.5px] w-[305.1px] surface-paper ${failure ? "top-[34.6px] h-[414.7px]" : "top-[40.1px] h-[483.8px]"}`}
          />
          <div
            className={`absolute top-[57px] left-[47px] grid w-[240px] place-items-center text-center leading-7 font-semibold ${failure ? "h-[370px] bg-[#efeadf]" : "h-[450px] bg-ci-lilac"}`}
          >
            {failure ? (
              <div role="alert" className="flex flex-col items-center pt-1">
                <Image
                  src="/icons/video-slash.svg"
                  alt=""
                  width={64}
                  height={64}
                />
                <h1 className="mt-2.5">คลิปนี้เปิดไม่ได้</h1>
              </div>
            ) : (
              <>
                <p>กำลังเปิดคลิป…</p>
                <Player
                  key={`${clip.id} ${attempt}`}
                  video={clip.video}
                  title={clip.caption}
                  onFail={(why) => void fail(why)}
                />
              </>
            )}
          </div>
          <Image
            src="/textures/washi-dot.png"
            alt=""
            width={92}
            height={28}
            className="absolute top-[11px] left-[121px] h-7 w-[92px] max-w-none -rotate-3 opacity-94 drop-shadow-[0_2px_2px_#3a223047]"
          />
          {several && (
            <button
              type="button"
              aria-label="คลิปถัดไป"
              className={`absolute right-5 grid size-11 place-items-center rounded-control ${failure ? "top-[230px]" : "top-[250px]"}`}
              onClick={next}
            >
              <Image
                src="/icons/caret-right.svg"
                alt=""
                width={30}
                height={30}
              />
            </button>
          )}
        </div>
      </div>
      <p
        ref={count}
        tabIndex={-1}
        className={`outline-none ${failure ? "" : "text-sm leading-[22px] text-ink-muted"}`}
      >
        คลิปที่ {index + 1} จาก {clips.length}
      </p>
      {failure ? (
        <p>
          {failure.why === "gone"
            ? `เจ้าของอาจลบหรือตั้งเป็นส่วนตัว${failure.told ? " ระบบแจ้งทีมให้เปลี่ยนคลิปแล้ว" : ""}`
            : "TikTok ยังเปิดคลิปนี้ให้ไม่ได้ เน็ตอาจช้า หรือคลิปอาจถูกลบไปแล้ว"}
        </p>
      ) : (
        <>
          <h1 className="text-[21px] leading-8 font-bold wrap-anywhere">
            {clip.caption}
          </h1>
          <p className="mt-1 text-sm leading-[22px] text-ink-muted">
            เล่นผ่าน TikTok ซึ่งจะรู้ว่ามีคนเปิดดูจากเว็บนี้
          </p>
        </>
      )}
      <div className="mt-auto flex flex-col items-center gap-1 pt-6 pb-1.5">
        {failure ? (
          several ? (
            <>
              <button
                type="button"
                className={`${mainButton} w-full`}
                onClick={next}
              >
                ดูคลิปถัดไป
              </button>
              <button type="button" className={quietButton} onClick={again}>
                ลองเปิดอีกครั้ง
              </button>
            </>
          ) : (
            <button
              type="button"
              className={`${mainButton} w-full`}
              onClick={again}
            >
              ลองเปิดอีกครั้ง
            </button>
          )
        ) : (
          chats.length > 0 && (
            <button
              type="button"
              aria-haspopup="dialog"
              className={`${mainButton} w-full`}
              onClick={() => setSending(true)}
            >
              ส่งเข้าแชทของเรา
            </button>
          )
        )}
      </div>
      {sending && (
        <SendSheet
          clip={clip}
          chats={chats}
          wanted={chat}
          onSent={(sentTo) => router.push(`/buddy/messages?chat=${sentTo}`)}
          onClose={() => setSending(false)}
        />
      )}
    </div>
  );
}
