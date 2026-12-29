"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { z } from "zod";

const tiktok = "https://www.tiktok.com";
/** Without a word from the player for this long, the clip does not open. */
const WAIT_MS = 10_000;

/** What the player says. See https://developers.tiktok.com/doc/embed-player */
const said = z.object({
  "x-tiktok-player": z.literal(true),
  type: z.string(),
  value: z.unknown(),
});
const failure = z.object({ errorCode: z.number() });
const GONE = 1001;
/** The browser did not let it start by itself. It can still be pressed. */
const NOT_STARTED = 3002;

/**
 * TikTok's own player, for one clip. Give it the video as its key, and never show
 * two at once: each is as heavy as a whole page. It does not start by itself.
 */
export function Player({
  video,
  title,
  onFail,
}: {
  video: string;
  title: string;
  /** `gone` when TikTok says that there is no such video, or not any more. */
  onFail: (why: "gone" | "stuck") => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const answered = useRef(false);
  const fail = useEffectEvent(onFail);
  // In the HTML from the server, it would load twice, because the browser starts
  // again when React moves it to its place. It could also speak before we listen.
  const inBrowser = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    const timer = answered.current
      ? undefined
      : setTimeout(() => fail("stuck"), WAIT_MS);
    function listen({ origin, source, data }: MessageEvent) {
      if (origin !== tiktok || source !== frame.current?.contentWindow) return;
      const message = said.safeParse(data);
      if (!message.success) return;
      answered.current = true;
      clearTimeout(timer);
      if (message.data.type !== "onPlayerError") return;
      const code = failure.safeParse(message.data.value).data?.errorCode;
      if (code !== NOT_STARTED) fail(code === GONE ? "gone" : "stuck");
    }
    addEventListener("message", listen);
    return () => {
      clearTimeout(timer);
      removeEventListener("message", listen);
    };
  }, []);

  // Next.js keeps a page that someone left, and the clip would play on.
  useLayoutEffect(() => {
    const player = frame.current;
    return () =>
      player?.contentWindow?.postMessage(
        { type: "pause", "x-tiktok-player": true },
        tiktok,
      );
  }, [inBrowser]);

  if (!inBrowser) return null;
  return (
    <iframe
      ref={frame}
      // At the end, more from the same person instead of what TikTok picks.
      src={`${tiktok}/player/v1/${video}?rel=0`}
      title={`คลิปจาก TikTok: ${title}`}
      allow="fullscreen"
      className="absolute inset-0 size-full border-0"
    />
  );
}
