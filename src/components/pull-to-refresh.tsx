"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/** How far the page has to be down for letting go to refresh it. */
const ENOUGH = 64;
/** The page follows less and less, up to this. */
const MOST = 130;
/** A refresh that is over sooner still shows that it happened. */
const AT_LEAST = 700;

const follow = (moved: number) => MOST * (1 - Math.exp(-moved / 190));

/** Whether what was touched moves by itself, or the page can not be pulled. */
function isTaken(target: EventTarget | null) {
  if (scrollY > 0 || document.querySelector("dialog[open], main[data-fixed]"))
    return true;
  for (
    let element = target instanceof Element ? target : null;
    element && element !== document.body;
    element = element.parentElement
  ) {
    const { overflowY, touchAction } = getComputedStyle(element);
    if (touchAction === "none" || element.matches("input, textarea, select"))
      return true;
    if (
      /auto|scroll/.test(overflowY) &&
      element.scrollHeight > element.clientHeight
    )
      return true;
  }
  return false;
}

/** Pulling a page down from its top fetches it again, with a tape that winds. */
export function PullToRefresh() {
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  const busy = useRef(false);

  useEffect(() => {
    const page = document.documentElement;
    let start: { x: number; y: number } | undefined;
    let pull: number | undefined;

    function show(distance: number) {
      page.style.setProperty("--pull", `${distance}px`);
    }

    function move(event: TouchEvent) {
      const touch = event.touches[0];
      if (!start || !touch || event.touches.length > 1) return letGo();
      const down = touch.clientY - start.y;
      if (pull === undefined) {
        // The first move decides whose touch it is.
        if (down <= Math.abs(touch.clientX - start.x) || scrollY > 0)
          return stopWatching();
        const main = document.querySelector("main");
        if (!main) return stopWatching();
        page.style.setProperty(
          "--pull-from",
          `${main.getBoundingClientRect().top}px`,
        );
        page.dataset.pulling = "held";
      }
      // Or the browser scrolls, or does this in its own way.
      if (event.cancelable) event.preventDefault();
      pull = follow(Math.max(0, down));
      show(pull);
      page.toggleAttribute("data-pulled", pull >= ENOUGH);
    }

    function letGo() {
      stopWatching();
      if (pull === undefined) return;
      const enough = pull >= ENOUGH && navigator.onLine;
      pull = undefined;
      page.dataset.pulling = "let-go";
      show(enough ? ENOUGH : 0);
      if (!enough) return;
      busy.current = true;
      startLoading(async () => {
        router.refresh();
        await new Promise((done) => setTimeout(done, AT_LEAST));
      });
    }

    // Only while it can matter: a listener that may stop a scroll slows it down.
    function stopWatching() {
      start = undefined;
      removeEventListener("touchmove", move);
      removeEventListener("touchend", letGo);
      removeEventListener("touchcancel", letGo);
    }

    function begin(event: TouchEvent) {
      const touch = event.touches[0];
      if (start) return letGo();
      if (!touch || event.touches.length > 1 || busy.current) return;
      if (isTaken(event.target)) return;
      start = { x: touch.clientX, y: touch.clientY };
      addEventListener("touchmove", move, { passive: false });
      addEventListener("touchend", letGo);
      addEventListener("touchcancel", letGo);
    }

    addEventListener("touchstart", begin, { passive: true });
    return () => {
      removeEventListener("touchstart", begin);
      stopWatching();
    };
  }, [router]);

  // The page goes back up once what was fetched is on it.
  useEffect(() => {
    if (loading || !busy.current) return;
    busy.current = false;
    document.documentElement.style.setProperty("--pull", "0px");
  }, [loading]);

  return (
    <>
      <div aria-hidden className="pull-reels">
        {["/reel-me.png", "/reel-mate.png"].map((src) => (
          <Image
            key={src}
            src={src}
            alt=""
            width={34}
            height={34}
            className={loading ? "winding" : ""}
          />
        ))}
      </div>
      <p role="status" className="sr-only">
        {loading && "กำลังโหลดใหม่"}
      </p>
    </>
  );
}
